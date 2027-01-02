package com.aimsp.intelligence.domain.architecture;

import com.aimsp.intelligence.dto.ArchitectureDto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class ArchitectureController {

    private final ArchitectureService architectureService;
    private final ArchitectureDesignJobService designJobService;

    // ── 과제별 Agentic 상세설계 잡 & 불변 버전관리 ──

    @PostMapping("/api/engagements/{engagementId}/architecture/generate")
    public ResponseEntity<ArchitectureDto.DesignJobStatus> startAgenticDesign(
            @PathVariable Long engagementId,
            @Valid @RequestBody(required = false) ArchitectureDto.GenerateRevisionRequest request) {
        ArchitectureDto.GenerateRevisionRequest safeReq = request != null
                ? request
                : new ArchitectureDto.GenerateRevisionRequest(null, "INITIAL", "AUTO", null, null, null, null);
        return ResponseEntity.ok(designJobService.start(engagementId, safeReq));
    }

    @GetMapping("/api/engagements/{engagementId}/architecture/job-status")
    public ResponseEntity<ArchitectureDto.DesignJobStatus> getDesignJobStatus(@PathVariable Long engagementId) {
        return ResponseEntity.ok(designJobService.getStatus(engagementId));
    }

    @DeleteMapping("/api/engagements/{engagementId}/architecture/generate")
    public ResponseEntity<ArchitectureDto.DesignJobStatus> cancelAgenticDesign(@PathVariable Long engagementId) {
        return ResponseEntity.ok(designJobService.cancel(engagementId));
    }

    @GetMapping("/api/engagements/{engagementId}/architecture/revisions")
    public ResponseEntity<List<ArchitectureDto.RevisionResponse>> listRevisions(@PathVariable Long engagementId) {
        return ResponseEntity.ok(architectureService.listRevisions(engagementId));
    }

    @GetMapping("/api/engagements/{engagementId}/architecture/revisions/{revisionId}")
    public ResponseEntity<ArchitectureDto.RevisionResponse> getRevision(
            @PathVariable Long engagementId,
            @PathVariable Long revisionId) {
        return ResponseEntity.ok(architectureService.getRevision(engagementId, revisionId));
    }

    @PutMapping("/api/engagements/{engagementId}/architecture/revisions/{revisionId}/status")
    public ResponseEntity<ArchitectureDto.RevisionResponse> updateRevisionStatus(
            @PathVariable Long engagementId,
            @PathVariable Long revisionId,
            @Valid @RequestBody ArchitectureDto.UpdateRevisionStatusRequest request) {
        return ResponseEntity.ok(architectureService.updateRevisionStatus(engagementId, revisionId, request));
    }

    @GetMapping("/api/engagements/{engagementId}/architecture/compare")
    public ResponseEntity<ArchitectureDto.RevisionCompareResponse> compareRevisions(
            @PathVariable Long engagementId,
            @RequestParam Long baseId,
            @RequestParam Long targetId) {
        return ResponseEntity.ok(architectureService.compareRevisions(engagementId, baseId, targetId));
    }

    // ── 버전 대상 현황·질문 Q&A 이력 ──

    @GetMapping("/api/engagements/{engagementId}/architecture/qa")
    public ResponseEntity<List<ArchitectureDto.QaLogResponse>> listQaLogs(
            @PathVariable Long engagementId,
            @RequestParam(required = false) Long revisionId) {
        return ResponseEntity.ok(architectureService.listQaLogs(engagementId, revisionId));
    }

    @PostMapping("/api/engagements/{engagementId}/architecture/revisions/{revisionId}/qa")
    public ResponseEntity<ArchitectureDto.QaLogResponse> askQuestion(
            @PathVariable Long engagementId,
            @PathVariable Long revisionId,
            @Valid @RequestBody ArchitectureDto.QaRequest request) {
        return ResponseEntity.ok(architectureService.askQuestion(engagementId, revisionId, request));
    }

    @PostMapping("/api/engagements/{engagementId}/architecture/revisions/{revisionId}/promote-pattern")
    public ResponseEntity<ArchitectureDto.PatternResponse> promoteToPattern(
            @PathVariable Long engagementId,
            @PathVariable Long revisionId) {
        return ResponseEntity.ok(architectureService.promoteRevisionToPattern(engagementId, revisionId));
    }

    // ── ADR 관리 ──

    @GetMapping("/api/engagements/{engagementId}/architecture/adrs")
    public ResponseEntity<List<ArchitectureDto.AdrResponse>> listAdrs(@PathVariable Long engagementId) {
        return ResponseEntity.ok(architectureService.listAdrs(engagementId));
    }

    @PostMapping("/api/engagements/{engagementId}/architecture/adrs")
    public ResponseEntity<ArchitectureDto.AdrResponse> createAdr(
            @PathVariable Long engagementId,
            @Valid @RequestBody ArchitectureDto.AdrRequest request) {
        return ResponseEntity.ok(architectureService.createAdr(engagementId, request));
    }

    @DeleteMapping("/api/engagements/{engagementId}/architecture/adrs/{adrId}")
    public ResponseEntity<Void> deleteAdr(
            @PathVariable Long engagementId,
            @PathVariable Long adrId) {
        architectureService.deleteAdr(engagementId, adrId);
        return ResponseEntity.noContent().build();
    }

    // ── 레퍼런스 패턴 라이브러리 & 전체 과제 아키텍처 아카이브 ──

    @GetMapping("/api/architecture/patterns")
    public ResponseEntity<List<ArchitectureDto.PatternResponse>> listPatterns(
            @RequestParam(required = false) String stackType) {
        return ResponseEntity.ok(architectureService.listPatterns(stackType));
    }

    @PostMapping("/api/architecture/patterns")
    public ResponseEntity<ArchitectureDto.PatternResponse> createPattern(
            @Valid @RequestBody ArchitectureDto.PatternRequest request) {
        return ResponseEntity.ok(architectureService.createPattern(request));
    }

    @DeleteMapping("/api/architecture/patterns/{patternId}")
    public ResponseEntity<Void> deletePattern(@PathVariable Long patternId) {
        architectureService.deletePattern(patternId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/architecture/archive")
    public ResponseEntity<List<ArchitectureDto.RevisionResponse>> searchArchive(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String stackType,
            @RequestParam(required = false) String industry,
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(architectureService.searchArchive(keyword, stackType, industry, status));
    }
}
