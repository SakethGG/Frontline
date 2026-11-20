"""Optional personal modules: the Running and Health trackers from the Be-Better project.

When config.BEBETTER_DIR holds that project, its UIs are served at /running/ and /health/ and its APIs
under /api/running and /api/health. Without it Frontline runs exactly as before.
"""

import logging
import sys

from fastapi import FastAPI

from . import config

log = logging.getLogger("frontline.features")
enabled = False


def mount(app: FastAPI) -> bool:
    global enabled
    path = config.BEBETTER_DIR
    if not (path / "bebetter.py").is_file():
        log.info("Running/Health trackers not found at %s (set FRONTLINE_BEBETTER_DIR to enable them)", path)
        return False
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))
    try:
        import bebetter
        bebetter.mount(app)
    except Exception:
        log.exception("Couldn't load the Running/Health trackers from %s", path)
        return False
    enabled = True
    log.info("Running/Health trackers loaded from %s", path)
    return True
