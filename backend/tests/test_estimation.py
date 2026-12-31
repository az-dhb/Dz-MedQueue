from datetime import datetime, timedelta, timezone

import pytest

from app.models.ticket import TicketStatus
from app.services.estimation import QueueTicket, estimate_cascade

START = datetime(2027, 1, 4, 9, 0, tzinfo=timezone.utc)
END = START + timedelta(hours=3)


def at(minutes):
    return START + timedelta(minutes=minutes)


def ticket(n, status=TicketStatus.EN_ATTENTE, duration=20, **kwargs):
    return QueueTicket(n, n, status, duration, **kwargs)


def run(tickets, now=START):
    return estimate_cascade(tickets, now=now, day_start=START, day_end=END)


def times(result):
    return [(e.ticket_id, e.estimated_time) for e in result.estimates]


def test_empty_queue():
    result = run([])
    assert result.estimates == [] and not result.overflow


def test_durations_accumulate_in_arrival_order():
    result = run([ticket(2, duration=10), ticket(1), ticket(3)])
    assert times(result) == [(1, at(0)), (2, at(20)), (3, at(30))]
    assert [e.queue_position for e in result.estimates] == [1, 2, 3]


def test_before_opening_starts_at_day_start():
    assert times(run([ticket(1)], now=at(-60))) == [(1, at(0))]


def test_urgent_goes_after_called_patient_and_before_others():
    result = run(
        [
            ticket(1),
            ticket(2, TicketStatus.APPELE),
            ticket(3, duration=30, is_priority=True),
        ]
    )
    assert times(result) == [(2, at(0)), (3, at(20)), (1, at(50))]


@pytest.mark.parametrize("now, expected", [(5, 20), (35, 35)])
def test_current_consultation_on_time_or_overrunning(now, expected):
    current = ticket(1, TicketStatus.EN_CONSULTATION, started_at=at(0))
    assert times(run([current, ticket(2)], now=at(now))) == [(2, at(expected))]


def test_absent_and_finished_are_ignored():
    result = run(
        [ticket(1, TicketStatus.ABSENT), ticket(2, TicketStatus.TERMINE), ticket(3)]
    )
    assert times(result) == [(3, at(0))]


def test_delay_shifts_late_patient_and_followers():
    result = run([ticket(1, delay_min=15), ticket(2)])
    assert times(result) == [(1, at(15)), (2, at(35))]


def test_overflow_after_day_end():
    assert run([ticket(1, duration=200), ticket(2)]).overflow


def test_consultation_without_start_is_rejected():
    with pytest.raises(ValueError):
        run([ticket(1, TicketStatus.EN_CONSULTATION)])


def test_available_at_delays_patient_until_available():
    result = run(
        [
            ticket(1, available_at=at(30)),
            ticket(2),
        ]
    )

    assert times(result) == [
        (1, at(30)),
        (2, at(50)),
    ]


def test_available_at_in_the_past_does_not_delay_patient():
    result = run(
        [
            ticket(1, available_at=at(-10)),
            ticket(2),
        ]
    )

    assert times(result) == [
        (1, at(0)),
        (2, at(20)),
    ]


def test_delay_and_available_at_are_both_respected():
    result = run(
        [
            ticket(1, delay_min=15, available_at=at(40)),
            ticket(2),
        ]
    )

    assert times(result) == [
        (1, at(40)),
        (2, at(60)),
    ]


def test_naive_available_at_is_rejected():
    naive_datetime = datetime(2027, 1, 4, 9, 30)

    with pytest.raises(ValueError, match="naive available_at"):
        run(
            [
                ticket(1, available_at=naive_datetime),
            ]
        )
