"""Preview and import the approved four-lesson development dataset."""

import argparse
import json
import sys
from pathlib import Path

from app.config import get_settings
from app.content_import import import_demo, preview
from app.demo_content import DEFAULT_SOURCE, ContentValidationError


def main() -> int:
    parser = argparse.ArgumentParser(description="Demo knowledge import; never publishes official content")
    parser.add_argument("action", choices=("preview", "import-demo"))
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    args = parser.parse_args()
    try:
        result = preview(get_settings(), args.source) if args.action == "preview" else import_demo(get_settings(), args.source)
        print(json.dumps(result.public(), ensure_ascii=False, indent=2))
        return 0
    except (OSError, ValueError, ContentValidationError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
