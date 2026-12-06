package ru.piratbolot.ai.calendar.web

import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RestController
import ru.piratbolot.ai.calendar.meeting.CreateMeetingRequest
import ru.piratbolot.ai.calendar.meeting.Meeting
import ru.piratbolot.ai.calendar.meeting.MeetingService

/**
 * Операция `/public/v1/meetings` (ADR-0005, ADR-0006): подтверждение Записи —
 * создание Встречи; конвейер проверок фиксирован.
 */
@RestController
class MeetingsController(
    private val meetingService: MeetingService,
) {
    @PostMapping("/public/v1/meetings")
    fun create(
        @RequestBody request: CreateMeetingRequest,
    ): ResponseEntity<Meeting> = ResponseEntity.status(HttpStatus.CREATED).body(meetingService.create(request))
}
