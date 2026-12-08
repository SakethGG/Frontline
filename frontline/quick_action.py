"""The macOS side of the reading assistant: a Quick Action that sends the text you highlighted in
Preview to Frontline, which explains it in a window floating beside the PDF.

    python -m frontline.quick_action --install     # add "Explain with Frontline" (shortcut ⌃⌥E)
    python -m frontline.quick_action --uninstall
    echo "some text" | python -m frontline.quick_action   # what the Quick Action runs

Highlight text in Preview, then press ⌃⌥E (or right-click ▸ Services ▸ Explain with Frontline). The
Quick Action asks Preview which PDF is open, so the AI reads the whole paper, not just the passage.
If Frontline isn't running it is started. This module uses only the standard library, so it starts fast.
"""

import json
import plistlib
import subprocess
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT_FILE = ROOT / "data" / ".port"   # written by the desktop app (desktop.py) while it runs
MAC_APP = Path.home() / "Applications" / "Frontline.app"
NAME = "Explain with Frontline"
WORKFLOW = Path.home() / "Library" / "Services" / f"{NAME}.workflow"
SHORTCUT = "^~e"  # ⌃⌥E, in the NSServices key-equivalent notation (^ control, ~ option, @ command, $ shift)
PDF_APPS = {"com.apple.Preview": "Preview"}


def _notify(text: str) -> None:
    script = 'on run argv\ndisplay notification (item 1 of argv) with title "Frontline"\nend run'
    subprocess.run(["osascript", "-e", script, text], capture_output=True)


def _front_bundle_id() -> str:
    """The app you selected the text in (Quick Actions leave it in front). No permission needed."""
    try:
        asn = subprocess.run(["lsappinfo", "front"], capture_output=True, text=True, timeout=3).stdout.strip()
        out = subprocess.run(["lsappinfo", "info", "-only", "bundleid", asn], capture_output=True, text=True, timeout=3).stdout
        return out.rsplit("=", 1)[-1].strip().strip('"')
    except (OSError, subprocess.SubprocessError):
        return ""


def _open_pdf() -> str:
    """Path of the PDF in Preview's front window ('' if Preview isn't in front or won't say).
    The first time, macOS asks whether the Quick Action may control Preview: allow it."""
    app = PDF_APPS.get(_front_bundle_id())
    if not app:
        return ""
    script = (f'tell application "{app}"\n'
              '  try\n    return path of document of front window\n'
              '  on error\n    return path of front document\n  end try\nend tell')
    try:
        out = subprocess.run(["osascript", "-e", script], capture_output=True, text=True, timeout=5)
        return out.stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return ""


def _base_urls() -> list[str]:
    ports = []
    try:
        ports.append(int(PORT_FILE.read_text().strip()))
    except (OSError, ValueError):
        pass
    if 8000 not in ports:
        ports.append(8000)  # a plain `uvicorn … --port 8000` server
    return [f"http://127.0.0.1:{p}" for p in ports]


def _post(base: str, payload: dict) -> dict:
    req = urllib.request.Request(f"{base}/api/assistant/sessions", data=json.dumps(payload).encode(),
                                 headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read())


def send(text: str) -> None:
    payload = {"text": text[:20000], "pdf_path": _open_pdf()}
    for attempt in range(2):
        for base in _base_urls():
            try:
                res = _post(base, payload)
            except urllib.error.HTTPError as e:
                detail = json.loads(e.read() or b"{}").get("detail") if e.headers.get_content_type() == "application/json" else ""
                _notify(f"Couldn't explain that: {detail or e.reason}")
                return
            except (urllib.error.URLError, OSError):
                continue
            if not res.get("shown"):  # no desktop window to show it in: use the browser
                subprocess.run(["open", base + res["url"]])
            return
        if attempt == 0:
            if not MAC_APP.exists():
                _notify("Frontline isn't running. Open it, then try again.")
                return
            subprocess.run(["open", "-g", str(MAC_APP)])  # start it in the background, then retry
            for _ in range(60):
                time.sleep(0.5)
                if PORT_FILE.exists():
                    try:
                        urllib.request.urlopen(_base_urls()[0] + "/api/status", timeout=2)
                        break
                    except (urllib.error.URLError, OSError):
                        pass
    _notify("Frontline didn't start in time. Open it, then try again.")


# ---------------------------------------------------------------- install

def _action(command: str) -> dict:
    """One "Run Shell Script" action that gets the selected text on stdin."""
    return {
        "action": {
            "AMAccepts": {"Container": "List", "Optional": True, "Types": ["com.apple.cocoa.string"]},
            "AMActionVersion": "2.0.3",
            "AMApplication": ["Automator"],
            "AMParameterProperties": {"COMMAND_STRING": {}, "CheckedForUserDefaultShell": {}, "inputMethod": {},
                                      "shell": {}, "source": {}},
            "AMProvides": {"Container": "List", "Types": ["com.apple.cocoa.string"]},
            "ActionBundlePath": "/System/Library/Automator/Run Shell Script.action",
            "ActionName": "Run Shell Script",
            "ActionParameters": {"COMMAND_STRING": command, "CheckedForUserDefaultShell": True,
                                 "inputMethod": 0, "shell": "/bin/bash", "source": ""},
            "BundleIdentifier": "com.apple.RunShellScript",
            "CFBundleVersion": "2.0.3",
            "CanShowSelectedItemsWhenRun": False,
            "CanShowWhenRun": True,
            "Category": ["AMCategoryUtilities"],
            "Class Name": "RunShellScriptAction",
            "InputUUID": str(uuid.uuid4()).upper(),
            "Keywords": ["Shell", "Script", "Command", "Run", "Unix"],
            "OutputUUID": str(uuid.uuid4()).upper(),
            "UUID": str(uuid.uuid4()).upper(),
            "UnlocalizedApplications": ["Automator"],
            "arguments": {
                "0": {"default value": 0, "name": "inputMethod", "required": "0", "type": "0", "uuid": "0"},
                "1": {"default value": False, "name": "CheckedForUserDefaultShell", "required": "0", "type": "0", "uuid": "1"},
                "2": {"default value": "", "name": "source", "required": "0", "type": "0", "uuid": "2"},
                "3": {"default value": "", "name": "COMMAND_STRING", "required": "0", "type": "0", "uuid": "3"},
                "4": {"default value": "/bin/sh", "name": "shell", "required": "0", "type": "0", "uuid": "4"},
            },
            "isViewVisible": 1,
            "location": "309.000000:253.000000",
            "nibPath": "/System/Library/Automator/Run Shell Script.action/Contents/Resources/Base.lproj/main.nib",
        },
        "isViewVisible": 1,
    }


def install() -> None:
    python = Path(sys.executable)  # the venv's python
    command = f'cd "{ROOT}" && exec "{python}" -m frontline.quick_action'
    contents = WORKFLOW / "Contents"
    contents.mkdir(parents=True, exist_ok=True)
    with open(contents / "Info.plist", "wb") as f:
        plistlib.dump({
            "CFBundleName": NAME,
            "NSServices": [{
                "NSMenuItem": {"default": NAME},
                "NSMessage": "runWorkflowAsService",
                "NSRequiredContext": {"NSTextContent": "String"},
                "NSSendTypes": ["public.utf8-plain-text"],
            }],
        }, f)
    with open(contents / "document.wflow", "wb") as f:
        plistlib.dump({
            "AMApplicationBuild": "523",
            "AMApplicationVersion": "2.10",
            "AMDocumentVersion": "2",
            "actions": [_action(command)],
            "connectors": {},
            "workflowMetaData": {
                "applicationBundleIDsByPath": {},
                "applicationPaths": [],
                "inputTypeIdentifier": "com.apple.Automator.text",
                "outputTypeIdentifier": "com.apple.Automator.nothing",
                "presentationMode": 11,
                "processesInput": False,
                "serviceInputTypeIdentifier": "com.apple.Automator.text",
                "serviceOutputTypeIdentifier": "com.apple.Automator.nothing",
                "serviceProcessesInput": False,
                "systemImageName": "NSActionTemplate",
                "useAutomaticInputType": False,
                "workflowTypeIdentifier": "com.apple.Automator.servicesMenu",
            },
        }, f)
    # the keyboard shortcut, as System Settings ▸ Keyboard ▸ Keyboard Shortcuts ▸ Services would store it
    key = f"(null) - {NAME} - runWorkflowAsService"
    subprocess.run(["defaults", "write", "pbs", "NSServicesStatus", "-dict-add", f'"{key}"',  # defaults parses it as a plist string
                    f'{{ "enabled_context_menu" = 1; "enabled_services_menu" = 1; "key_equivalent" = "{SHORTCUT}"; }}'],
                   check=True)
    subprocess.run(["/System/Library/CoreServices/pbs", "-flush"], capture_output=True)
    subprocess.run(["/System/Library/CoreServices/pbs", "-update"], capture_output=True)
    print(f"Installed {WORKFLOW}\n"
          "Highlight text in Preview and press ⌃⌥E (Control-Option-E), or right-click ▸ Services ▸ "
          f"{NAME}.\nThe first time, allow it to control Preview so it knows which PDF you're reading.\n"
          "If the shortcut doesn't respond, quit and reopen Preview, or set it in System Settings ▸ Keyboard ▸ "
          "Keyboard Shortcuts ▸ Services ▸ Text.")


def uninstall() -> None:
    import shutil

    shutil.rmtree(WORKFLOW, ignore_errors=True)
    subprocess.run(["/System/Library/CoreServices/pbs", "-update"], capture_output=True)
    print(f"Removed {WORKFLOW}")


if __name__ == "__main__":
    if sys.platform != "darwin":
        sys.exit("The reading assistant's Quick Action is for macOS.")
    if "--install" in sys.argv:
        install()
    elif "--uninstall" in sys.argv:
        uninstall()
    else:
        selected = sys.stdin.read().strip()
        if selected:
            send(selected)
