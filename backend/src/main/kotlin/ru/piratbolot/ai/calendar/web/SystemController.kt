package ru.piratbolot.ai.calendar.web

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/**
 * Временный health под корпоративную схему URL; удалить после появления доменного API.
 */
@RestController
@RequestMapping("/public/v1/system")
class SystemController {
    @GetMapping("/health")
    fun health(): HealthResponse = HealthResponse(status = "UP")
}
