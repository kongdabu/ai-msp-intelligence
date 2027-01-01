package com.aimsp.intelligence.domain.analysis;

import com.aimsp.intelligence.dto.AnalysisDto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/engagements/{engagementId}")
@RequiredArgsConstructor
public class BusinessAnalysisController {

    private final BusinessAnalysisService analysisService;

    // ── As-Is 업무 프로세스 ──

    @GetMapping("/processes")
    public ResponseEntity<List<AnalysisDto.ProcessResponse>> listProcesses(@PathVariable Long engagementId) {
        return ResponseEntity.ok(analysisService.listProcesses(engagementId));
    }

    @PostMapping("/processes")
    public ResponseEntity<AnalysisDto.ProcessResponse> createProcess(
            @PathVariable Long engagementId,
            @Valid @RequestBody AnalysisDto.ProcessRequest request) {
        return ResponseEntity.ok(analysisService.createProcess(engagementId, request));
    }

    @PutMapping("/processes/{processId}")
    public ResponseEntity<AnalysisDto.ProcessResponse> updateProcess(
            @PathVariable Long engagementId,
            @PathVariable Long processId,
            @Valid @RequestBody AnalysisDto.ProcessRequest request) {
        return ResponseEntity.ok(analysisService.updateProcess(engagementId, processId, request));
    }

    @DeleteMapping("/processes/{processId}")
    public ResponseEntity<Void> deleteProcess(
            @PathVariable Long engagementId,
            @PathVariable Long processId) {
        analysisService.deleteProcess(engagementId, processId);
        return ResponseEntity.noContent().build();
    }

    // ── AX 유스케이스 ──

    @GetMapping("/use-cases")
    public ResponseEntity<List<AnalysisDto.UseCaseResponse>> listUseCases(@PathVariable Long engagementId) {
        return ResponseEntity.ok(analysisService.listUseCases(engagementId));
    }

    @PostMapping("/use-cases")
    public ResponseEntity<AnalysisDto.UseCaseResponse> createUseCase(
            @PathVariable Long engagementId,
            @Valid @RequestBody AnalysisDto.UseCaseRequest request) {
        return ResponseEntity.ok(analysisService.createUseCase(engagementId, request));
    }

    @PutMapping("/use-cases/{useCaseId}")
    public ResponseEntity<AnalysisDto.UseCaseResponse> updateUseCase(
            @PathVariable Long engagementId,
            @PathVariable Long useCaseId,
            @Valid @RequestBody AnalysisDto.UseCaseRequest request) {
        return ResponseEntity.ok(analysisService.updateUseCase(engagementId, useCaseId, request));
    }

    @DeleteMapping("/use-cases/{useCaseId}")
    public ResponseEntity<Void> deleteUseCase(
            @PathVariable Long engagementId,
            @PathVariable Long useCaseId) {
        analysisService.deleteUseCase(engagementId, useCaseId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/use-cases/generate")
    public ResponseEntity<List<AnalysisDto.UseCaseResponse>> generateUseCases(@PathVariable Long engagementId) {
        return ResponseEntity.ok(analysisService.generateUseCases(engagementId));
    }

    // ── 요구사항 ──

    @GetMapping("/requirements")
    public ResponseEntity<List<AnalysisDto.RequirementResponse>> listRequirements(@PathVariable Long engagementId) {
        return ResponseEntity.ok(analysisService.listRequirements(engagementId));
    }

    @PostMapping("/requirements")
    public ResponseEntity<AnalysisDto.RequirementResponse> createRequirement(
            @PathVariable Long engagementId,
            @Valid @RequestBody AnalysisDto.RequirementRequest request) {
        return ResponseEntity.ok(analysisService.createRequirement(engagementId, request));
    }

    @PutMapping("/requirements/{reqId}")
    public ResponseEntity<AnalysisDto.RequirementResponse> updateRequirement(
            @PathVariable Long engagementId,
            @PathVariable Long reqId,
            @Valid @RequestBody AnalysisDto.RequirementRequest request) {
        return ResponseEntity.ok(analysisService.updateRequirement(engagementId, reqId, request));
    }

    @DeleteMapping("/requirements/{reqId}")
    public ResponseEntity<Void> deleteRequirement(
            @PathVariable Long engagementId,
            @PathVariable Long reqId) {
        analysisService.deleteRequirement(engagementId, reqId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/requirements/generate")
    public ResponseEntity<List<AnalysisDto.RequirementResponse>> generateRequirements(@PathVariable Long engagementId) {
        return ResponseEntity.ok(analysisService.generateRequirements(engagementId));
    }
}
