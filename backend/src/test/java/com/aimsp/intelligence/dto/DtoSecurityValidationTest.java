package com.aimsp.intelligence.dto;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class DtoSecurityValidationTest {

    private static Validator validator;

    @BeforeAll
    static void setUp() {
        validator = Validation.buildDefaultValidatorFactory().getValidator();
    }

    @Test
    void RadarReport_출처_URL에_javascript_스킴이_들어오면_검증에_실패한다() {
        RadarReportDto.SourceRequest badSource = new RadarReportDto.SourceRequest(
                "Evil", "제목", "javascript:alert(document.domain)", LocalDate.now(), "OFFICIAL"
        );
        Set<ConstraintViolation<RadarReportDto.SourceRequest>> violations = validator.validate(badSource);

        assertThat(violations).isNotEmpty();
        assertThat(violations).anyMatch(v -> v.getPropertyPath().toString().equals("url"));
    }

    @Test
    void RadarReport_출처_URL이_https_스킴이면_검증을_통과한다() {
        RadarReportDto.SourceRequest goodSource = new RadarReportDto.SourceRequest(
                "OpenAI", "공식 발표", "https://openai.com/news", LocalDate.now(), "OFFICIAL"
        );
        Set<ConstraintViolation<RadarReportDto.SourceRequest>> violations = validator.validate(goodSource);

        assertThat(violations).isEmpty();
    }

    @Test
    void 대용량_미팅_메모와_아키텍처_질문은_크기_상한을_초과하면_차단된다() {
        FdeDto.MeetingRequest oversizedMeeting = new FdeDto.MeetingRequest(
                "미팅", LocalDateTime.now(), "DISCOVERY", "참석자", "A".repeat(50_001)
        );
        ArchitectureDto.QaRequest oversizedQa = new ArchitectureDto.QaRequest("Q".repeat(5_001));

        assertThat(validator.validate(oversizedMeeting)).isNotEmpty();
        assertThat(validator.validate(oversizedQa)).isNotEmpty();
        assertThat(validator.validate(new ArchitectureDto.QaRequest("망분리 환경 대안은?"))).isEmpty();
        assertThat(validator.validate(new RadarReportDto.UpsertRequest(
                LocalDate.now(), "AI_SERVICES_RADAR", "제목", "요약", "해석", "# 본문", "v1", List.of()
        ))).isNotEmpty();
    }
}
