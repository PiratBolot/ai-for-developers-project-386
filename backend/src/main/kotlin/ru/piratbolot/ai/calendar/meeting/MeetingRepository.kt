package ru.piratbolot.ai.calendar.meeting

import org.springframework.stereotype.Component
import java.time.LocalDate

/**
 * Хранилище Встреч (GLOSSARY). Таблицы Встреч ещё нет — она появится вместе с
 * подтверждением Записи (тикет #28); до тех пор занятых интервалов не бывает,
 * и Слоты вычисляются только из Доступности. Сигнатура уже вычитает интервалы
 * Встреч даты — чистое ядро SlotCalculator готово к их появлению.
 */
@Component
class MeetingRepository {
    /** Интервалы существующих Встреч даты в Поясе календаря. */
    fun findIntervalsByDate(date: LocalDate): List<BusyInterval> = emptyList()
}
