"""The backend's layout (Decision 47): the top level holds what every area needs and imports no area,
and no other area imports crm/.
"""

import ast
from collections.abc import Iterator
from pathlib import Path

import accountable

PACKAGE = Path(accountable.__file__).parent
# The folders at the top level that aren't a business area. Any other folder is one, a new one too.
NOT_AREAS = {"migrations", "routes", "seed"}
# The files that put the app together from its areas.
ASSEMBLY = {"main.py", "migrations/env.py", "seed/data.py"}


def areas() -> set[str]:
    return {path.relative_to(PACKAGE).parts[0] for path in PACKAGE.glob("*/**/*.py")} - NOT_AREAS


def imported(path: Path) -> Iterator[str]:
    """Every module a file imports, wherever in the file, and every name it takes from one."""
    for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
        if isinstance(node, ast.Import):
            yield from (name.name for name in node.names)
        elif isinstance(node, ast.ImportFrom):
            # A relative import would hide which area it's from, and nothing here uses one.
            assert node.level == 0, f"{path} has a relative import"
            yield from (f"{node.module}.{name.name}" for name in node.names)


def area_imports() -> dict[str, set[str]]:
    """The areas each file imports, other than its own, by the file's path in the package."""
    found: dict[str, set[str]] = {}
    for path in PACKAGE.rglob("*.py"):
        file = path.relative_to(PACKAGE)
        modules = [module.split(".") for module in imported(path)]
        used = {module[1] for module in modules if module[0] == "accountable" and len(module) > 1}
        others = (used & areas()) - {file.parts[0]}
        if others:
            found[file.as_posix()] = others
    return found


def test_the_top_level_imports_no_area_apart_from_the_files_that_put_the_app_together() -> None:
    top_level = {file for file in area_imports() if file.split("/")[0] not in areas()}
    assert top_level == ASSEMBLY


def test_no_other_area_imports_the_crm() -> None:
    assert {"company", "crm", "products"} <= areas()
    in_areas = {file: used for file, used in area_imports().items() if file.split("/")[0] in areas()}
    assert [file for file, used in in_areas.items() if "crm" in used] == []
