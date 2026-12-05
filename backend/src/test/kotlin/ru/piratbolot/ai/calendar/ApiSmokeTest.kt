package ru.piratbolot.ai.calendar

import org.hamcrest.Matchers.`is`
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Import
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration::class)
class ApiSmokeTest {
    @Autowired
    private lateinit var mockMvc: MockMvc

    @Test
    fun `actuator health is up`() {
        mockMvc
            .get("/actuator/health")
            .andExpect {
                status { isOk() }
                jsonPath("$.status") { value(`is`("UP")) }
            }
    }

    @Test
    fun `temporary public health matches contract`() {
        mockMvc
            .get("/public/v1/system/health")
            .andExpect {
                status { isOk() }
                jsonPath("$.status") { value(`is`("UP")) }
            }
    }
}
