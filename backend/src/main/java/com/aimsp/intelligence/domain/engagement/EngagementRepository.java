package com.aimsp.intelligence.domain.engagement;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface EngagementRepository extends JpaRepository<Engagement, Long> {

    List<Engagement> findAllByOrderByUpdatedAtDesc();

    List<Engagement> findByStatusOrderByUpdatedAtDesc(String status);
}
