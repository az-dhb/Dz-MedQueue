import pytest

from app.models import IllegalTransitionError, Ticket, TicketStatus, User


def test_transition_records_history():
    t = Ticket(status=TicketStatus.EN_ATTENTE)
    t.transition_to(TicketStatus.APPELE, User(id=1))
    assert t.status == TicketStatus.APPELE and t.called_at is not None
    assert t.history[0].from_status == TicketStatus.EN_ATTENTE


def test_illegal_transition_leaves_ticket_unchanged():
    t = Ticket(status=TicketStatus.TERMINE)
    with pytest.raises(IllegalTransitionError):
        t.transition_to(TicketStatus.APPELE, User(id=1))
    assert t.status == TicketStatus.TERMINE and t.history == []
