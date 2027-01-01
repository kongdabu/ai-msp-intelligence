package com.aimsp.intelligence.domain.architecture;

import com.aimsp.intelligence.dto.ArchitectureDto;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.concurrent.CancellationException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 시간이 걸리는 Agentic 멀티스텝 아키텍처 상세설계를 비동기 백그라운드 잡으로 실행하고
 * 실시간 단계·진행률 조회 및 취소 기능을 제공한다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ArchitectureDesignJobService {

    private final ArchitectureService architectureService;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Map<Long, ArchitectureDto.DesignJobStatus> statuses = new ConcurrentHashMap<>();
    private final Map<Long, Future<?>> runningTasks = new ConcurrentHashMap<>();
    private final Map<Long, AtomicBoolean> cancelFlags = new ConcurrentHashMap<>();

    public synchronized ArchitectureDto.DesignJobStatus start(
            Long engagementId, ArchitectureDto.GenerateRevisionRequest req) {
        ArchitectureDto.DesignJobStatus current = statuses.get(engagementId);
        if (current != null && ("RUNNING".equals(current.status()) || "CANCELLING".equals(current.status()))) {
            return current;
        }

        LocalDateTime startedAt = LocalDateTime.now();
        AtomicBoolean cancelled = new AtomicBoolean(false);
        cancelFlags.put(engagementId, cancelled);

        ArchitectureDto.DesignJobStatus initial = new ArchitectureDto.DesignJobStatus(
                engagementId, "RUNNING", "SYNTHESIZING_OPTIONS", 10, null,
                "Agentic 아키텍처 상세설계 파이프라인을 시작했습니다.", startedAt, null
        );
        statuses.put(engagementId, initial);

        Future<?> future = executor.submit(() -> {
            try {
                ArchitectureDto.RevisionResponse saved = architectureService.generateNewRevision(
                        engagementId,
                        req,
                        (step, percent) -> statuses.put(engagementId, new ArchitectureDto.DesignJobStatus(
                                engagementId, "RUNNING", step, percent, null,
                                stepMessage(step), startedAt, null
                        ))
                );
                if (cancelled.get()) {
                    statuses.put(engagementId, new ArchitectureDto.DesignJobStatus(
                            engagementId, "CANCELLED", "CANCELLED", 0, saved.id(),
                            "사용자가 설계 작업을 취소했습니다.", startedAt, LocalDateTime.now()
                    ));
                } else {
                    statuses.put(engagementId, new ArchitectureDto.DesignJobStatus(
                            engagementId, "COMPLETED", "COMPLETED", 100, saved.id(),
                            "v" + saved.versionNo() + " 상세설계서 및 ADR 생성이 완료되었습니다.",
                            startedAt, LocalDateTime.now()
                    ));
                }
            } catch (CancellationException e) {
                statuses.put(engagementId, new ArchitectureDto.DesignJobStatus(
                        engagementId, "CANCELLED", "CANCELLED", 0, null,
                        "사용자가 설계 작업을 취소했습니다.", startedAt, LocalDateTime.now()
                ));
            } catch (Exception e) {
                if (cancelled.get() || Thread.currentThread().isInterrupted()) {
                    statuses.put(engagementId, new ArchitectureDto.DesignJobStatus(
                            engagementId, "CANCELLED", "CANCELLED", 0, null,
                            "사용자가 설계 작업을 취소했습니다.", startedAt, LocalDateTime.now()
                    ));
                } else {
                    log.error("Agentic 아키텍처 설계 실패 (engagementId={}): {}", engagementId, e.getMessage(), e);
                    statuses.put(engagementId, new ArchitectureDto.DesignJobStatus(
                            engagementId, "FAILED", "FAILED", 0, null,
                            e.getMessage() != null ? e.getMessage() : "아키텍처 설계 중 오류가 발생했습니다.",
                            startedAt, LocalDateTime.now()
                    ));
                }
            } finally {
                runningTasks.remove(engagementId);
            }
        });
        runningTasks.put(engagementId, future);
        return initial;
    }

    public ArchitectureDto.DesignJobStatus getStatus(Long engagementId) {
        return statuses.getOrDefault(engagementId, ArchitectureDto.DesignJobStatus.idle(engagementId));
    }

    public synchronized ArchitectureDto.DesignJobStatus cancel(Long engagementId) {
        Future<?> task = runningTasks.get(engagementId);
        if (task == null) {
            return getStatus(engagementId);
        }
        cancelFlags.computeIfAbsent(engagementId, ignored -> new AtomicBoolean(false)).set(true);
        ArchitectureDto.DesignJobStatus prev = getStatus(engagementId);
        ArchitectureDto.DesignJobStatus cancelling = new ArchitectureDto.DesignJobStatus(
                engagementId, "CANCELLING", prev.currentStep(), prev.progressPercent(),
                null, "설계 작업 취소를 요청했습니다.", prev.startedAt(), null
        );
        statuses.put(engagementId, cancelling);
        task.cancel(true);
        return cancelling;
    }

    private String stepMessage(String step) {
        return switch (step) {
            case "SYNTHESIZING_OPTIONS" -> "1단계: 1·2단계 컨텍스트 종합 및 OSS / AWS·Azure·GCP / GCP+OSS 멀티 옵션 탐색 중...";
            case "AUTHORING_DETAILED_DESIGN" -> "2단계: HLD+LLD 상세설계서 7개 챕터 · Mermaid 다이어그램 · FinOps 집필 중...";
            case "CRITIQUING" -> "3단계: 아키텍처 크리틱 에이전트가 요구사항·망분리·보안 정합성 검증 중...";
            case "REFINING" -> "3-b단계: 크리틱 피드백 반영 자동 보완 루프 실행 중...";
            case "SAVING" -> "4단계: 불변 버전 스냅샷 및 ADR 영구 저장 중...";
            default -> "Agentic 아키텍처 상세설계 실행 중...";
        };
    }

    @PreDestroy
    public void shutdown() {
        executor.shutdownNow();
    }
}
