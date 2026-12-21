package com.osis.tempo_backend.member.service;

import com.osis.tempo_backend.member.dto.user.UserLoginRequest;
import com.osis.tempo_backend.member.dto.user.UserRegisterRequest;
import com.osis.tempo_backend.member.dto.user.UserResponse;
import com.osis.tempo_backend.member.entity.UserCredentialEntity;
import com.osis.tempo_backend.member.entity.UserEntity;
import com.osis.tempo_backend.member.entity.UserSettingEntity;
import com.osis.tempo_backend.member.repository.UserCredentialRepository;
import com.osis.tempo_backend.member.repository.UserRepository;
import com.osis.tempo_backend.member.repository.UserSettingRepository;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.nio.charset.StandardCharsets;

// @Service: 회원가입 업무를 담당하는 객체로 Spring 컨테이너에 등록한다.
// Controller는 HTTP 요청만 처리하고, 실제 가입 절차는 이 클래스에 위임한다.
@Service
public class AuthService {

    // final: 생성자에서 전달받은 의존성 참조를 이후 변경하지 않는다.
    private final UserRepository userRepository;
    private final UserSettingRepository userSettingRepository;
    private final UserCredentialRepository userCredentialRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;

    // 생성자 주입: Spring이 관리하는 Repository와 PasswordEncoder Bean을 전달받는다.
    // 생성자가 하나이므로 @Autowired를 별도로 작성할 필요가 없다.
    public AuthService(
            UserRepository userRepository,
            UserSettingRepository userSettingRepository,
            UserCredentialRepository userCredentialRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager
    ) {
        this.userRepository = userRepository;
        this.userSettingRepository = userSettingRepository;
        this.userCredentialRepository = userCredentialRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
    }

    // @Transactional: 세 테이블 저장을 하나의 DB 트랜잭션으로 묶는다.
    // Spring을 통해 호출할 때 기본적으로 런타임 예외가 발생하면 전체 저장을 롤백한다.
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
        // 2. 이메일 정규화: 앞뒤 공백 제거 및 로케일에 관계없이 소문자로 통일한다.
        String email = request.email()
                .strip()
                .toLowerCase(Locale.ROOT);

        // 가입 정책: 서버에서도 길이를 검증한다. 기본 BCrypt는 UTF-8 72바이트까지 지원한다.
        if (email.length() > 254 || !email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")
                || request.displayName().length() > 100
                || request.password().length() < 8
                || request.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("가입 입력값이 올바르지 않습니다.");
        }

        // 3. 이메일 중복 확인: 로그인 식별자인 login_email을 기준으로 조회한다.
        // 동시 가입은 이 조회만으로 방지할 수 없으므로 DB UNIQUE 제약도 유지해야 한다.
        if (userCredentialRepository.existsByLoginEmail(email)) {
            throw new IllegalArgumentException("이미 가입된 이메일입니다.");
        }
        // 4. 비밀번호 해시 생성: 평문 비밀번호 대신 PasswordEncoder의 단방향 해시만 저장한다.
        String passwordHash =
                passwordEncoder.encode(request.password());

        // 5. 회원정보 저장: JPA Repository에 저장을 요청하고 생성된 회원 객체를 받는다.
        UserEntity user = userRepository.save(
                new UserEntity(email, request.displayName())
        );

        // 6. 기본 환경설정 저장: @MapsId로 회원 UUID를 PK/FK로 공유한다.
        userSettingRepository.save(
                new UserSettingEntity(user)
        );

        // 7. 인증정보 저장: 자체 로그인 이메일과 비밀번호 해시를 회원에 연결한다.
        userCredentialRepository.save(
                new UserCredentialEntity(
                        user,
                        email,
                        passwordHash
                )
        );

        // 8. Response DTO 반환: 외부에 필요한 회원 정보만 전달하며 비밀번호와 해시는 제외한다.
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getDisplayName(),
                user.getProfileImageUrl(),
                user.getStatus(),
                user.getCreatedAt()
        );
    }
    // 로그인 검증만 담당한다. HTTP Session 저장은 Controller가 담당한다.
    public Authentication login(UserLoginRequest request) {

        // 로그인 입력값 검증
        if (request == null
                || request.email() == null
                || request.email().isBlank()
                || request.password() == null
                || request.password().isBlank()) {
            throw new IllegalArgumentException("필수 입력값이 누락되었습니다.");
        }

        // 이메일 정규화
        String email = request.email()
                .strip()
                .toLowerCase(Locale.ROOT);

        if (email.length() > 254 || request.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("로그인 입력값이 올바르지 않습니다.");
        }

        // 인증 전 이메일과 비밀번호를 담는 요청 객체
        UsernamePasswordAuthenticationToken token =
                UsernamePasswordAuthenticationToken.unauthenticated(
                        email,
                        request.password()
                );

        // Spring Security에 로그인 인증 위임
        return authenticationManager.authenticate(token);
    }
}
