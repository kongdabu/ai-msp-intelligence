package com.aimsp.intelligence.domain.architecture;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ArchitecturePatternRepository extends JpaRepository<ArchitecturePattern, Long> {

    List<ArchitecturePattern> findAllByOrderByCreatedAtDesc();

    List<ArchitecturePattern> findByStackTypeOrderByCreatedAtDesc(String stackType);
}
