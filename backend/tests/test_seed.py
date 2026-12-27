from sqlalchemy import func, select

from app import seed as seed_module
from app.models import Specialty, Ticket


def test_seed_can_run_twice(session_factory):
    with session_factory() as db:
        seed_module.seed(db, "Passw0rd!x")
        seed_module.seed(db, "Passw0rd!x")
        assert db.scalar(select(func.count(Ticket.id))) == 4


def test_invalid_csv_rows_are_reported(session_factory, tmp_path):
    path = tmp_path / "bad.csv"
    path.write_text("name,avg_duration_min\n,10\nX,abc\nOk,10\n", encoding="utf-8")
    with session_factory() as db:
        assert len(seed_module.import_specialties(db, path)) == 2
        assert db.scalars(select(Specialty.name)).all() == ["Ok"]


def test_seed_works_without_default_specialty_in_csv(
    session_factory, tmp_path, monkeypatch
):
    path = tmp_path / "other.csv"
    path.write_text("name,avg_duration_min\nCardiologie,25\n", encoding="utf-8")
    monkeypatch.setattr(seed_module.import_specialties, "__defaults__", (path,))
    with session_factory() as db:
        seed_module.seed(db, "Passw0rd!x")
        assert db.scalar(select(func.count(Ticket.id))) == 4
