package com.osis.tempo_backend.member.service;

import com.osis.tempo_backend.member.entity.UserCredentialEntity;
import com.osis.tempo_backend.member.entity.UserEntity;
import com.osis.tempo_backend.member.entity.UserStatus;
import com.osis.tempo_backend.member.repository.UserCredentialRepository;
import com.osis.tempo_backend.member.repository.UserRepository;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

// @Service: Spring이 관리하는 인증정보 조회 객체로 등록한다.
// UserDetailsService는 Spring Security가 제공하는 규격이며 별도의 로그인 API가 아니다.
// AuthService가 이 클래스를 직접 호출하지 않는 이유: DAO Provider가 인터페이스를 통해 호출한다.
// DaoAuthenticationProvider가 인증 시 호출해 Tempo DB의 회원정보를 가져온다.
@Service
public class CustomUserDetailsService implements UserDetailsService {

    // 회원 프로필과 계정 상태 조회 담당.
    private final UserRepository userRepository;
    // 로그인 식별자와 비밀번호 해시 조회 담당.
    private final UserCredentialRepository userCredentialRepository;

    // 생성자 주입: 인증정보 조회와 회원 상태 확인에 필요한 Repository를 전달받는다.
    public CustomUserDetailsService(
            UserRepository userRepository,
            UserCredentialRepository userCredentialRepository
    ) {
        this.userRepository = userRepository;
        this.userCredentialRepository = userCredentialRepository;
    }

    // @Override: UserDetailsService 인터페이스의 조회 메서드를 구현한다.
    // @Transactional(readOnly = true): 회원정보 조회용 트랜잭션이며 쓰기 작업을 하지 않는다.
    // username은 Tempo에서 로그인 이메일을 의미한다. 비밀번호 비교는 Provider가 담당한다.
    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String username)
            throws UsernameNotFoundException {

        // 회원가입과 같은 이메일 정규화 규칙을 적용한다.
        String email = username.strip()
                .toLowerCase(Locale.ROOT);

        // 인증정보 테이블에서 로그인 이메일과 저장된 비밀번호 해시를 조회한다.
        UserCredentialEntity credential =
                this.userCredentialRepository.findByLoginEmail(email)
                        .orElseThrow(() ->
                                new UsernameNotFoundException(
                                        "회원을 찾을 수 없습니다."
                                )
                        );

        // 인증정보의 회원 UUID로 프로필과 계정 상태를 조회한다.
        UserEntity user =
                this.userRepository.findById(credential.getUserId())
                        .orElseThrow(() ->
                                new UsernameNotFoundException(
                                        "회원을 찾을 수 없습니다."
                                )
                        );

        // Spring Security는 Tempo의 Entity/테이블 구조를 모르므로 공통 UserDetails 규격으로 변환한다.
        // 이 객체는 인증 검증에 필요한 식별자, 해시, 계정 상태, 권한을 제공한다.
        // Tempo Entity를 Spring Security 전용 UserDetails 객체로 변환한다.
        // 반환 후 제어는 DaoAuthenticationProvider로 다시 돌아가며 그곳에서 PasswordEncoder.matches()가 실행된다.
        // USER는 초기 권한이며 ROLE_USER로 변환된다. ACTIVE가 아닌 계정은 비활성 처리한다.
        // 해시는 인증 엔진 내부에서만 사용하고 HTTP 응답으로 반환하지 않는다.
        return User.withUsername(credential.getLoginEmail())
                .password(credential.getPasswordHash())
                .roles("USER")
                .disabled(user.getStatus() != UserStatus.ACTIVE)
                .build();
    }
}
