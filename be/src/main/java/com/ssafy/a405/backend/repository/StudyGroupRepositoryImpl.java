package com.ssafy.a405.backend.repository;

import com.ssafy.a405.backend.domain.entity.StudyGroup;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;

@Repository
public class StudyGroupRepositoryImpl implements StudyGroupRepositoryCustom {

    @PersistenceContext
    private EntityManager em;

    @Override
    public Page<StudyGroup> findFilteredGroups(String high, String mid, String low, Long jobId, Pageable pageable) {
        // 1) 공통 Joins 및 Where 절 구성
        StringBuilder commonJpql = new StringBuilder();
        commonJpql.append("from StudyGroup g ");
        commonJpql.append("join GroupJobMapping gjm on g.id = gjm.group.id ");
        commonJpql.append("join gjm.job j ");
        commonJpql.append("where g.deletedAt is null ");

        if (jobId != null) {
            commonJpql.append("and j.jobId = :jobId ");
        } else {
            if (StringUtils.hasText(high))
                commonJpql.append("and j.highLevel = :high ");
            if (StringUtils.hasText(mid))
                commonJpql.append("and j.midLevel = :mid ");
            if (StringUtils.hasText(low))
                commonJpql.append("and j.lowLevel = :low ");
        }

        // 2) 콘텐츠 데이터 조회 쿼리 생성
        StringBuilder contentJpql = new StringBuilder("select distinct g ");
        contentJpql.append(commonJpql);
        contentJpql.append("order by g.createdAt desc");

        TypedQuery<StudyGroup> query = em.createQuery(contentJpql.toString(), StudyGroup.class);

        // 3) 카운트 쿼리 생성 (distinct id 사용)
        StringBuilder countJpql = new StringBuilder("select count(distinct g.id) ");
        countJpql.append(commonJpql);

        TypedQuery<Long> countQuery = em.createQuery(countJpql.toString(), Long.class);

        // 4) 공통 파라미터 세팅
        setParameters(query, countQuery, high, mid, low, jobId);

        // 5) 페이징 처리 및 결과 반환
        Long total = countQuery.getSingleResult();
        query.setFirstResult((int) pageable.getOffset());
        query.setMaxResults(pageable.getPageSize());

        List<StudyGroup> groups = query.getResultList();

        return new PageImpl<>(groups, pageable, total);
    }

    private void setParameters(TypedQuery<?> query, TypedQuery<Long> countQuery,
            String high, String mid, String low, Long jobId) {
        if (jobId != null) {
            query.setParameter("jobId", jobId);
            countQuery.setParameter("jobId", jobId);
        } else {
            if (StringUtils.hasText(high)) {
                query.setParameter("high", high);
                countQuery.setParameter("high", high);
            }
            if (StringUtils.hasText(mid)) {
                query.setParameter("mid", mid);
                countQuery.setParameter("mid", mid);
            }
            if (StringUtils.hasText(low)) {
                query.setParameter("low", low);
                countQuery.setParameter("low", low);
            }
        }
    }
}
