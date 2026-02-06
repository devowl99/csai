package com.ssafy.a405.backend.init;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.a405.backend.domain.entity.GroupMember;
import com.ssafy.a405.backend.domain.entity.StudyGroup;
import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.domain.enums.GroupRole;
import com.ssafy.a405.backend.repository.GroupMemberRepository;
import com.ssafy.a405.backend.repository.StudyGroupRepository;
import com.ssafy.a405.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

@Slf4j
@Component
@Profile("dev")
@Order(4)
@RequiredArgsConstructor
public class GroupMemberDataSeeder implements ApplicationRunner {

    private final GroupMemberRepository groupMemberRepository;
    private final StudyGroupRepository studyGroupRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        Path path = Path.of("data/group_members.json");
        if (!Files.exists(path)) {
            log.warn("GroupMemberDataSeeder skipped (group_members.json not found)");
            return;
        }

        List<Map<String, String>> members =
                objectMapper.readValue(path.toFile(), new TypeReference<>() {});

        for (Map<String, String> m : members) {
            StudyGroup group = studyGroupRepository.findByTitle(m.get("groupTitle"))
                    .orElseThrow(() -> new IllegalStateException("Group not found: " + m.get("groupTitle")));

            User user = userRepository.findByEmail(m.get("userEmail"))
                    .orElseThrow(() -> new IllegalStateException("User not found: " + m.get("userEmail")));

            GroupRole role = GroupRole.valueOf(m.get("role"));

            groupMemberRepository.save(
                    GroupMember.create(group, user, role)
            );
        }

        log.info("GroupMemberDataSeeder completed ({} members)", members.size());
    }
}
