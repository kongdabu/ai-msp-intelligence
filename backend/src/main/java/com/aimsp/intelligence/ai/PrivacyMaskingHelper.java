package com.aimsp.intelligence.ai;

import com.aimsp.intelligence.domain.engagement.Engagement;
import com.aimsp.intelligence.domain.facing.Stakeholder;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * AI 모델(Gemini)로 고객 과제 데이터를 전송할 때 고객사명·이해관계자 실명을 가명으로 치환(마스킹)하고,
 * 응답 텍스트를 사용자 표시용으로 원복할 수 있는 헬퍼다.
 */
@Component
public class PrivacyMaskingHelper {

    public record MaskingContext(boolean enabled, Map<String, String> realToAlias) {
        public String mask(String input) {
            if (!enabled || input == null || input.isBlank()) {
                return input;
            }
            String result = input;
            for (Map.Entry<String, String> entry : realToAlias.entrySet()) {
                if (entry.getKey() != null && !entry.getKey().isBlank()) {
                    result = result.replace(entry.getKey(), entry.getValue());
                }
            }
            return result;
        }

        public String unmask(String input) {
            if (!enabled || input == null || input.isBlank()) {
                return input;
            }
            String result = input;
            for (Map.Entry<String, String> entry : realToAlias.entrySet()) {
                if (entry.getValue() != null && !entry.getValue().isBlank()) {
                    result = result.replace(entry.getValue(), entry.getKey());
                }
            }
            return result;
        }
    }

    public MaskingContext buildContext(Engagement engagement, List<Stakeholder> stakeholders) {
        if (engagement == null || !engagement.isAnonymizeForAi()) {
            return new MaskingContext(false, Map.of());
        }

        Map<String, String> mapping = new LinkedHashMap<>();
        String clientAlias = (engagement.getClientAlias() != null && !engagement.getClientAlias().isBlank())
                ? engagement.getClientAlias().trim()
                : "고객사-" + (engagement.getId() != null ? engagement.getId() : "A");

        if (engagement.getClientName() != null && !engagement.getClientName().isBlank()) {
            mapping.put(engagement.getClientName().trim(), clientAlias);
        }

        if (stakeholders != null) {
            int idx = 1;
            for (Stakeholder s : stakeholders) {
                if (s.getName() != null && !s.getName().isBlank()) {
                    String alias = (s.getAliasName() != null && !s.getAliasName().isBlank())
                            ? s.getAliasName().trim()
                            : "이해관계자-" + idx;
                    mapping.put(s.getName().trim(), alias);
                    idx++;
                }
            }
        }
        return new MaskingContext(true, mapping);
    }
}
