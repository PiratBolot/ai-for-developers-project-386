package ru.piratbolot.ai.calendar.web

import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import ru.piratbolot.ai.calendar.api.ApiFieldError
import ru.piratbolot.ai.calendar.api.InvalidRequestException
import ru.piratbolot.ai.calendar.meetingtype.CreateMeetingTypeRequest
import ru.piratbolot.ai.calendar.meetingtype.MeetingType
import ru.piratbolot.ai.calendar.meetingtype.MeetingTypeRepository
import ru.piratbolot.ai.calendar.support.UuidV7

/**
 * Операции `/public/v1/meeting-types` (ADR-0005).
 */
@RestController
@RequestMapping("/public/v1/meeting-types")
class MeetingTypeController(
    private val repository: MeetingTypeRepository,
) {
    /** Postgres хранит text без нулевых символов — U+0000 ошибка данных, а не 500. */
    private companion object {
        const val NUL = '\u0000'
    }

    @GetMapping
    fun list(): List<MeetingType> = repository.findAllOrderedByName()

    @PostMapping
    fun create(
        @RequestBody request: CreateMeetingTypeRequest,
    ): ResponseEntity<MeetingType> {
        val meetingType = buildValidated(request)
        repository.insert(meetingType)
        return ResponseEntity.status(HttpStatus.CREATED).body(meetingType)
    }

    /** Правила ADR-0005: непустое после trim и лимиты 100/500, длительность 5–1440. */
    private fun buildValidated(request: CreateMeetingTypeRequest): MeetingType {
        val name = request.name?.trim().orEmpty()
        val description = request.description?.trim().orEmpty()
        val durationMinutes = request.durationMinutes

        val errors =
            buildList {
                when {
                    name.isEmpty() -> add(ApiFieldError("name", "empty", "Введите название"))
                    name.contains(NUL) -> add(ApiFieldError("name", "nul_character", "Название содержит нулевой символ"))
                    name.length > 100 -> add(ApiFieldError("name", "too_long", "Название — максимум 100 символов"))
                }
                when {
                    description.isEmpty() -> add(ApiFieldError("description", "empty", "Введите описание"))
                    description.contains(NUL) -> {
                        add(ApiFieldError("description", "nul_character", "Описание содержит нулевой символ"))
                    }
                    description.length > 500 -> {
                        add(ApiFieldError("description", "too_long", "Описание — максимум 500 символов"))
                    }
                }
                if (durationMinutes == null || durationMinutes !in 5..1440) {
                    add(
                        ApiFieldError(
                            field = "durationMinutes",
                            code = "invalid",
                            message = "Длительность — целое число от 5 до 1440 минут",
                        ),
                    )
                }
            }
        if (errors.isNotEmpty()) {
            throw InvalidRequestException("Данные Типа встречи заполнены с ошибками", errors)
        }

        return MeetingType(
            id = UuidV7.generate(),
            name = name,
            description = description,
            durationMinutes = requireNotNull(durationMinutes),
        )
    }
}
