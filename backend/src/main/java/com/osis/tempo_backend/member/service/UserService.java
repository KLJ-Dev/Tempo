package com.osis.tempo_backend.member.service;

import com.osis.tempo_backend.member.dto.user.UserResponse;
import com.osis.tempo_backend.member.dto.user.UserUpdateRequest;
import com.osis.tempo_backend.member.entity.UserEntity;
import com.osis.tempo_backend.member.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class UserService {

    // 회원 Entity의 DB 접근을 담당하는 Spring Data JPA 객체.
    private final UserRepository userRepository;

    public UserService(UserRepository userRepository){
        this.userRepository = userRepository;
    }

    // 회원정보 조회
    @Transactional(readOnly = true)
    public UserResponse getUser(UUID userId)
    {
        UserEntity user = this.userRepository.findById(userId).orElseThrow(()->new IllegalArgumentException("회원을 찾을 수 없습니다."));
        return this.toResponse(user);
    }

    // 회원정보 수정
    @Transactional
    public UserResponse updateUser(UUID userId, UserUpdateRequest request
    ) {
        UserEntity user = this.userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("회원을 찾을 수 없습니다.")
                );

        // 관리 상태 Entity의 필드를 변경하면 쓰기 트랜잭션에서 JPA 변경 감지로 저장된다.
        user.updateProfile(
                request.displayName(),
                request.profileImageUrl()
        );

        return this.toResponse(user);
    }

    // Entity -> DTO 변환
    private UserResponse toResponse(UserEntity user) {
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getDisplayName(),
                user.getProfileImageUrl(),
                user.getStatus(),
                user.getCreatedAt()
        );
    }

}
