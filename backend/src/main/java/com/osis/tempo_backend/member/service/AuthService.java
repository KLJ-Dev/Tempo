package com.osis.tempo_backend.member.service;

import com.osis.tempo_backend.member.dto.user.UserRegisterRequest;
import com.osis.tempo_backend.member.dto.user.UserResponse;
import com.osis.tempo_backend.member.entity.UserCredentialEntity;
import com.osis.tempo_backend.member.entity.UserEntity;
import com.osis.tempo_backend.member.entity.UserSettingEntity;
import com.osis.tempo_backend.member.repository.UserCredentialRepository;
import com.osis.tempo_backend.member.repository.UserRepository;
import com.osis.tempo_backend.member.repository.UserSettingRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final UserSettingRepository userSettingRepository;
    private final UserCredentialRepository userCredentialRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthService(
            UserRepository userRepository,
            UserSettingRepository userSettingRepository,
            UserCredentialRepository userCredentialRepository,
            PasswordEncoder passwordEncoder)
    {
        this.userRepository = userRepository;
        this.userSettingRepository = userSettingRepository;
        this.userCredentialRepository = userCredentialRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public UserResponse register(UserRegisterRequest request){
        // 1. 기본 입력 검증
        if (request == null
                || request.email() == null
                || request.email().isBlank()
                || request.password() == null
                || request.password().isBlank()
                || request.displayName() == null
                || request.displayName().isBlank()) {
            throw new IllegalArgumentException("필수 입력값이 누락되었습니다.");
        }
        // 2. 이메일 정규화
        String email = request.email()
                .strip()
                .toLowerCase(Locale.ROOT);

        // 3. 이메일 중복 확인
        if (userCredentialRepository.existsByLoginEmail(email)) {
            throw new IllegalArgumentException("이미 가입된 이메일입니다.");
        }
        // 4. 비밀번호 해시 생성
        String passwordHash =
                passwordEncoder.encode(request.password());

        // 5. 회원정보 저장
        UserEntity user = userRepository.save(
                new UserEntity(email, request.displayName())
        );

        // 6. 기본 환경설정 저장
        userSettingRepository.save(
                new UserSettingEntity(user)
        );

        // 7. 인증정보 저장
        userCredentialRepository.save(
                new UserCredentialEntity(
                        user,
                        email,
                        passwordHash
                )
        );

        // 8. Response DTO 반환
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
