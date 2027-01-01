package com.aimsp.intelligence.ai;

import com.aimsp.intelligence.domain.engagement.Engagement;
import com.aimsp.intelligence.domain.facing.Stakeholder;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PrivacyMaskingHelperTest {

    private final PrivacyMaskingHelper helper = new PrivacyMaskingHelper();

    @Test
    void 가명_처리가_활성화되면_고객사명과_이해관계자명을_마스킹하고_원복한다() {
        Engagement engagement = new Engagement();
        engagement.setId(10L);
        engagement.setClientName("대한은행");
        engagement.setClientAlias("금융사-A");
        engagement.setAnonymizeForAi(true);

        Stakeholder s1 = new Stakeholder();
        s1.setName("홍길동");
        s1.setAliasName("IT본부장");

        PrivacyMaskingHelper.MaskingContext ctx = helper.buildContext(engagement, List.of(s1));

        String masked = ctx.mask("대한은행의 홍길동 본부장이 망분리 환경에서 Agentic AI 도입을 검토 중이다.");
        assertThat(masked).doesNotContain("대한은행").doesNotContain("홍길동");
        assertThat(masked).contains("금융사-A").contains("IT본부장");

        String unmasked = ctx.unmask(masked);
        assertThat(unmasked).contains("대한은행").contains("홍길동");
    }

    @Test
    void 가명_처리가_비활성화되면_원문을_그대로_유지한다() {
        Engagement engagement = new Engagement();
        engagement.setClientName("대한은행");
        engagement.setAnonymizeForAi(false);

        PrivacyMaskingHelper.MaskingContext ctx = helper.buildContext(engagement, List.of());

        assertThat(ctx.mask("대한은행 AX 과제")).isEqualTo("대한은행 AX 과제");
    }
}
