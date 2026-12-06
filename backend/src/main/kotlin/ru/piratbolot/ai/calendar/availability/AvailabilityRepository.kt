package ru.piratbolot.ai.calendar.availability

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.sql.ResultSet

/** Строка интервала из БД: день 1–7 (ISO, понедельник — 1) и границы минутами от полуночи. */
private data class StoredInterval(
    val dayOfWeek: Int,
    val startMinute: Int,
    val endMinute: Int,
)

/**
 * Хранилище Доступности (ADR-0002): единственная строка настроек с Поясом
 * календаря и интервалы семи дней. Время хранится минутами от полуночи
 * («24:00» — 1440); ответы — канонические, по возрастанию начала.
 */
@Component
class AvailabilityRepository(
    private val jdbcClient: JdbcClient,
) {
    fun findAvailability(): Availability {
        val timezone =
            jdbcClient
                .sql("SELECT timezone FROM availability_settings WHERE id = 1")
                .query(String::class.java)
                .single()
        val intervals =
            jdbcClient
                .sql(
                    """
                    SELECT day_of_week, start_minute, end_minute
                    FROM availability_interval
                    ORDER BY day_of_week, start_minute, end_minute
                    """.trimIndent(),
                ).query(::mapRow)
                .list()
        val byDay =
            intervals.groupBy({ it.dayOfWeek }) {
                AvailabilityInterval(start = toHhmm(it.startMinute), end = toHhmm(it.endMinute))
            }
        return Availability(
            timezone = timezone,
            monday = byDay[1].orEmpty(),
            tuesday = byDay[2].orEmpty(),
            wednesday = byDay[3].orEmpty(),
            thursday = byDay[4].orEmpty(),
            friday = byDay[5].orEmpty(),
            saturday = byDay[6].orEmpty(),
            sunday = byDay[7].orEmpty(),
        )
    }

    /**
     * Атомарная полная замена недели и Пояса календаря (ADR-0002): интервалы
     * стираются целиком, пояс обновляется, канонические интервалы вставляются
     * заново — одним транзакционным шагом.
     */
    @Transactional
    fun replaceAll(availability: Availability) {
        jdbcClient.sql("DELETE FROM availability_interval").update()
        jdbcClient
            .sql("UPDATE availability_settings SET timezone = :timezone WHERE id = 1")
            .param("timezone", availability.timezone)
            .update()
        availability
            .daysInWireOrder()
            .forEachIndexed { dayIndex, intervals ->
                for (interval in intervals) {
                    jdbcClient
                        .sql(
                            """
                            INSERT INTO availability_interval (day_of_week, start_minute, end_minute)
                            VALUES (:day_of_week, :start_minute, :end_minute)
                            """.trimIndent(),
                        ).param("day_of_week", dayIndex + 1)
                        .param("start_minute", toMinute(interval.start))
                        .param("end_minute", toMinute(interval.end))
                        .update()
                }
            }
    }

    private fun mapRow(
        rs: ResultSet,
        rowNumber: Int,
    ): StoredInterval =
        StoredInterval(
            dayOfWeek = rs.getInt("day_of_week"),
            startMinute = rs.getInt("start_minute"),
            endMinute = rs.getInt("end_minute"),
        )

    private fun toHhmm(minute: Int): String = "%02d:%02d".format(minute / 60, minute % 60)

    /** «HH:MM» → минуты от полуночи; «24:00» → 1440. */
    private fun toMinute(hhmm: String): Int {
        if (hhmm == "24:00") {
            return 24 * 60
        }
        return hhmm.substring(0, 2).toInt() * 60 + hhmm.substring(3, 5).toInt()
    }
}
