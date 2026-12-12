"""Preview and import content: the approved demo manuscript, or a needs_review knowledge package."""

import argparse
import json
import sys
from pathlib import Path

from app.config import get_settings
from app.content_import import import_demo, import_knowledge, preview, preview_knowledge
from app.demo_content import DEFAULT_SOURCE, ContentValidationError


def main() -> int:
    parser = argparse.ArgumentParser(description="Content import; never publishes official content")
    parser.add_argument("action", choices=("preview", "import-demo", "preview-knowledge", "import-knowledge"))
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE, help="demo manuscript (preview/import-demo)")
    parser.add_argument("--package", type=Path, help="knowledge package zip or knowledge.json (knowledge actions)")
    parser.add_argument("--upsert", action="store_true", help="Update existing needs_review content by stable ID")
    args = parser.parse_args()
    settings = get_settings()
    try:
        if args.action.endswith("knowledge"):
            if args.package is None:
                parser.error("--package is required for knowledge actions")
            result = (preview_knowledge if args.action == "preview-knowledge" else import_knowledge)(settings, args.package, args.upsert)
        else:
            result = preview(settings, args.source) if args.action == "preview" else import_demo(settings, args.source)
        print(json.dumps(result.public(), ensure_ascii=False, indent=2))
        return 0
    except (OSError, ValueError, ContentValidationError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
