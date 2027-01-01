package com.aimsp.intelligence.domain.analysis;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BusinessProcessRepository extends JpaRepository<BusinessProcess, Long> {

    List<BusinessProcess> findByEngagementIdOrderByStepOrderAscCreatedAtAsc(Long engagementId);

    Optional<BusinessProcess> findByIdAndEngagementId(Long id, Long engagementId);

    void deleteByEngagementId(Long engagementId);
}
