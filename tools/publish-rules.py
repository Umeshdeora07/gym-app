#!/usr/bin/env python3
"""Publish Gymzaro's firestore.rules to your Firebase project, without the Rules box in the Firebase console.

Use it when Firestore Database -> Rules keeps loading, or to publish new rules after an update.
Run it in Google Cloud Shell (shell.cloud.google.com), signed in with the Google account that owns the
Firebase project. Paste this one line, with your project ID at the end, and press Enter:

    curl -fsSL https://raw.githubusercontent.com/Umeshdeora07/gym-app/HEAD/tools/publish-rules.py | python3 - your-project-id

From a copy of this folder you can also run:  python3 tools/publish-rules.py your-project-id

It does what the Publish button does: it turns on the Firebase Rules API for the project if it is off,
uploads the rules and makes them the live rules of the (default) Firestore database.
It needs only Python 3 and the gcloud command, which Cloud Shell already has.
"""
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request

# Where the rules come from when this script is not inside a copy of the gym-app folder.
RULES_URL = os.environ.get('GYMZARO_RULES_URL', 'https://raw.githubusercontent.com/Umeshdeora07/gym-app/HEAD/firestore.rules')
# The next three are changed only by tests.
API = os.environ.get('GYMZARO_RULES_API', 'https://firebaserules.googleapis.com/v1')
GCLOUD = os.environ.get('GYMZARO_GCLOUD', 'gcloud')
WAIT = float(os.environ.get('GYMZARO_WAIT', '15'))


def stop(msg, detail=''):
    print('\nStopped: ' + msg)
    if detail:
        print('Details: ' + ' '.join(str(detail).split())[:600])
    sys.exit(1)


def wrong_account(project, detail):
    stop('this Google account cannot change the project "%s". Check the project ID, and check that the round '
         'picture at the top right of this page is the Google account you made the Firebase project with.' % project, detail)


def gcloud(*args):
    try:
        return subprocess.run([GCLOUD, *args, '--quiet'], capture_output=True, text=True, stdin=subprocess.DEVNULL)
    except FileNotFoundError:
        stop('the gcloud command is missing. Run this in Google Cloud Shell: shell.cloud.google.com')


def read_rules():
    # Inside a copy of the gym-app folder (tools/publish-rules.py), use the firestore.rules next to it.
    here = globals().get('__file__') or ''
    if here and not here.startswith('<'):
        tools = os.path.dirname(os.path.abspath(here))
        local = os.path.join(os.path.dirname(tools), 'firestore.rules')
        if os.path.basename(tools) == 'tools' and os.path.isfile(local):
            with open(local, encoding='utf-8') as f:
                return f.read(), local
    # Otherwise download them from GitHub.
    try:
        with urllib.request.urlopen(RULES_URL, timeout=30) as r:
            return r.read().decode('utf-8'), RULES_URL
    except (urllib.error.URLError, OSError) as e:
        stop('could not download the rules from GitHub. Check the internet connection and try again.', e)


def call(method, path, body, token, project):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode('utf-8'), method=method, headers={
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json; charset=utf-8',
        'x-goog-user-project': project,  # bill the call to the user's own project, as the Firebase console does
    })
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
            return r.status, (json.loads(raw) if raw else {})
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw)
        except ValueError:
            return e.code, {'error': {'message': raw.decode('utf-8', 'replace')}}
    except (urllib.error.URLError, OSError) as e:
        stop('could not reach Google. Check the internet connection and try again.', e)


def message(res):
    err = (res or {}).get('error') or {}
    return ('%s %s' % (err.get('status', ''), err.get('message', ''))).strip() or json.dumps(res)[:600]


def api(method, path, body, token, project):
    # Right after the Firebase Rules API is turned on, Google can take a minute or two to notice. Wait and try again.
    for attempt in range(10):
        code, res = call(method, path, body, token, project)
        text = json.dumps(res)
        if not (code == 403 and ('SERVICE_DISABLED' in text or 'has not been used' in text)):
            return code, res
        if attempt == 0:
            print('    Waiting for Google to finish turning on the Firebase Rules API (up to 2 minutes)...')
        time.sleep(WAIT)
    return code, res


def main():
    args = [a.strip().lower() for a in sys.argv[1:] if a.strip()]
    if len(args) != 1 or not re.fullmatch(r'[a-z][a-z0-9-]{4,28}[a-z0-9]', args[0]):
        stop('put your Firebase project ID at the end of the line, for example: ... | python3 - gymzaro\n'
             'You find it in Firebase: the gear icon -> Project settings -> Project ID.')
    project = args[0]
    print('Publishing the Gymzaro rules to the Firebase project "%s".' % project)

    rules, source = read_rules()
    if 'service cloud.firestore' not in rules:
        stop('the rules file looks wrong: it has no "service cloud.firestore" in it.', source)
    print('1/4 Got the rules (%s).' % source)

    print('2/4 Turning on the Firebase Rules API. If a box asks you to authorize Cloud Shell, press Authorize.')
    r = gcloud('services', 'enable', 'firebaserules.googleapis.com', '--project', project)
    if r.returncode != 0:
        err = (r.stderr or '') + (r.stdout or '')
        if re.search(r'permission|not found|does not exist|forbidden', err, re.I):
            wrong_account(project, err)
        stop('could not turn on the Firebase Rules API.', err)
    r = gcloud('auth', 'print-access-token')
    token = (r.stdout or '').strip()
    if r.returncode != 0 or not token:
        stop('could not sign in with gcloud. Press Authorize when Cloud Shell asks, then run the line again.', r.stderr)

    print('3/4 Uploading the rules...')
    code, res = api('POST', '/projects/%s/rulesets' % project,
                    {'source': {'files': [{'name': 'firestore.rules', 'content': rules}]}}, token, project)
    if code in (401, 403, 404):
        wrong_account(project, message(res))
    if code != 200 or not res.get('name'):
        stop('Google did not accept the rules.', message(res))
    ruleset = res['name']

    print('4/4 Making them the live rules...')
    release = 'projects/%s/releases/cloud.firestore' % project  # the (default) Firestore database
    code, res = api('PATCH', '/' + release, {'release': {'name': release, 'rulesetName': ruleset}}, token, project)
    if code == 404:  # the database has never had rules published: make the first release
        code, res = api('POST', '/projects/%s/releases' % project, {'name': release, 'rulesetName': ruleset}, token, project)
    if code in (401, 403):
        wrong_account(project, message(res))
    if code != 200:
        stop('Google did not make the rules live.', message(res))

    print('\nDone. The Gymzaro rules are now live on "%s". You do not need the Rules box any more.' % project)


if __name__ == '__main__':
    main()
