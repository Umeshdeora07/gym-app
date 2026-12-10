#!/usr/bin/env python3
"""Publish Gymzaro's firestore.rules to your Firebase project, without the Rules box in the Firebase console.

Use it when Firestore Database -> Rules keeps loading, or to publish new rules after an update.
Run it in Google Cloud Shell (shell.cloud.google.com), signed in with the Google account that owns the
Firebase project. Paste this one line, with your project ID at the end, and press Enter:

    curl -fsSL https://raw.githubusercontent.com/Umeshdeora07/gym-app/HEAD/tools/publish-rules.py | python3 - your-project-id

From a copy of this folder you can also run:  python3 tools/publish-rules.py your-project-id

To let an account open Gymzaro's admin page (admin.html), put its admin ID (shown on that page) after the project ID:

    curl -fsSL https://raw.githubusercontent.com/Umeshdeora07/gym-app/HEAD/tools/publish-rules.py | python3 - your-project-id your-admin-id

Without an admin ID, it keeps the admin accounts that are in the live rules already.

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
# The admin list in firestore.rules: function admin() { return signedIn() && request.auth.uid in ['ID', ...]; }
ADMIN_RE = re.compile(r"(function admin\(\) \{ return signedIn\(\) && request\.auth\.uid in \[)([^\]]*)(\]; \})")
UID_RE = re.compile(r'[A-Za-z0-9]{20,128}')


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
    data = None if body is None else json.dumps(body).encode('utf-8')
    req = urllib.request.Request(API + path, data=data, method=method, headers={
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


def admins_in(rules):
    m = ADMIN_RE.search(rules or '')
    return re.findall(r"'([A-Za-z0-9]{20,128})'", m.group(2)) if m else []


def with_admins(rules, ids):
    return ADMIN_RE.sub(lambda m: m.group(1) + ', '.join("'%s'" % i for i in ids) + m.group(3), rules, count=1)


def live_rules(token, project):
    """The rules that are live now, or '' when the database has none yet."""
    cant = 'could not read the live rules, so the admin accounts in them could not be kept. Nothing was changed. Try again in a minute.'
    code, res = api('GET', '/projects/%s/releases/cloud.firestore' % project, None, token, project)
    if code == 404:
        return ''
    if code in (401, 403):
        wrong_account(project, message(res))
    if code != 200 or not res.get('rulesetName'):
        stop(cant, message(res))
    code, res = api('GET', '/' + res['rulesetName'], None, token, project)
    if code != 200:
        stop(cant, message(res))
    return '\n'.join(f.get('content', '') for f in ((res.get('source') or {}).get('files') or []))


def main():
    args = [a.strip() for a in sys.argv[1:] if a.strip()]
    if not 1 <= len(args) <= 2 or not re.fullmatch(r'[a-z][a-z0-9-]{4,28}[a-z0-9]', args[0].lower()):
        stop('put your Firebase project ID at the end of the line, for example: ... | python3 - gymzaro\n'
             'You find it in Firebase: the gear icon -> Project settings -> Project ID.')
    project = args[0].lower()
    new_admin = args[1] if len(args) == 2 else ''
    if new_admin and not UID_RE.fullmatch(new_admin):
        stop('the admin ID looks wrong. Copy it from Gymzaro\'s admin page (admin.html), where it is shown after you sign in. '
             'It is a long mix of letters and numbers, like Xy12ab34Cd56ef78Gh90ij12Kl34.')
    print('Publishing the Gymzaro rules to the Firebase project "%s".' % project)

    rules, source = read_rules()
    if 'service cloud.firestore' not in rules:
        stop('the rules file looks wrong: it has no "service cloud.firestore" in it.', source)
    print('1/5 Got the rules (%s).' % source)

    print('2/5 Turning on the Firebase Rules API. If a box asks you to authorize Cloud Shell, press Authorize.')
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

    print('3/5 Checking who can open Gymzaro\'s admin page...')
    if ADMIN_RE.search(rules):
        admins = admins_in(live_rules(token, project))
        if new_admin and new_admin not in admins:
            admins.append(new_admin)
        rules = with_admins(rules, admins)
        if admins:
            print('    Admin accounts: ' + ', '.join(admins))
        else:
            print('    No admin account yet. To add yours, open admin.html on your Gymzaro website, sign in, and run the line it shows.')
    elif new_admin:
        stop('these rules have no admin list, so the admin ID can\'t be added. Use the newest firestore.rules from GitHub.')

    print('4/5 Uploading the rules...')
    code, res = api('POST', '/projects/%s/rulesets' % project,
                    {'source': {'files': [{'name': 'firestore.rules', 'content': rules}]}}, token, project)
    if code in (401, 403, 404):
        wrong_account(project, message(res))
    if code != 200 or not res.get('name'):
        stop('Google did not accept the rules.', message(res))
    ruleset = res['name']

    print('5/5 Making them the live rules...')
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
