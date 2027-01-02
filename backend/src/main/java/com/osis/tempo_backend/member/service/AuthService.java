package com.osis.tempo_backend.member.service;

import com.osis.tempo_backend.member.dto.user.UserLoginRequest;
import com.osis.tempo_backend.member.dto.user.UserRegisterRequest;
import com.osis.tempo_backend.member.dto.user.UserResponse;
import com.osis.tempo_backend.member.entity.UserCredentialEntity;
import com.osis.tempo_backend.member.entity.UserEntity;
import com.osis.tempo_backend.member.entity.UserStatus;
import com.osis.tempo_backend.member.entity.UserSettingEntity;
import com.osis.tempo_backend.member.repository.UserCredentialRepository;
import com.osis.tempo_backend.member.repository.UserRepository;
import com.osis.tempo_backend.member.repository.UserSettingRepository;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.UUID;
import java.nio.charset.StandardCharsets;

// @Service: 회원가입과 로그인 업무를 담당하는 객체로 Spring 컨테이너에 등록한다.
// Controller는 HTTP 요청/Session을 담당하고, 실제 회원 업무는 이 클래스에 위임한다.
@Service
public class AuthService {

    // final: 생성자에서 전달받은 의존성 참조를 이후 변경하지 않는다.
    // 회원 프로필 Entity의 DB 조회 및 저장 담당.
    private final UserRepository userRepository;
    // 회원별 환경설정 Entity의 DB 접근 담당.
    private final UserSettingRepository userSettingRepository;
    // 로그인 이메일과 비밀번호 해시의 DB 접근 담당.
    private final UserCredentialRepository userCredentialRepository;
    // SecurityConfig에서 등록한 비밀번호 해시 생성/검증 객체.
    private final PasswordEncoder passwordEncoder;
    // SecurityConfig에서 등록한 인증 요청 진입점. 실제 검증은 Provider에 위임한다.
    private final AuthenticationManager authenticationManager;

    // 생성자 주입: Repository(DB), PasswordEncoder(해시), AuthenticationManager(인증 엔진)를 전달받는다.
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
        if (this.userCredentialRepository.existsByLoginEmail(email)) {
            throw new IllegalArgumentException("이미 가입된 이메일입니다.");
        }
        // 4. 비밀번호 해시 생성: 평문 비밀번호 대신 PasswordEncoder의 단방향 해시만 저장한다.
        String passwordHash =
                this.passwordEncoder.encode(request.password());

        // 5. 회원정보 저장: JPA Repository에 저장을 요청하고 생성된 회원 객체를 받는다.
        UserEntity user = this.userRepository.save(
                new UserEntity(email, request.displayName())
        );

        // 6. 기본 환경설정 저장: @MapsId로 회원 UUID를 PK/FK로 공유한다.
        this.userSettingRepository.save(
                new UserSettingEntity(user)
        );

        // 7. 인증정보 저장: 자체 로그인 이메일과 비밀번호 해시를 회원에 연결한다.
        this.userCredentialRepository.save(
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
    // 로그인 검증 및 최근 인증 시각 갱신을 담당한다. HTTP Session 저장은 Controller가 담당한다.
    // 트랜잭션에서 회원 Entity를 조회하고 변경하면 commit 시 JPA가 변경사항을 반영한다.
    @Transactional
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

        // AuthenticationManager.authenticate()는 이메일/비밀번호 각각이 아니라 Authentication 객체를 받는다.
        // 따라서 두 입력값을 Spring Security의 표준 인증 요청 양식(Token)으로 묶는다.
        // unauthenticated()는 아직 검증되지 않은 요청임을 표시한다.
        // 인증 전 이메일과 비밀번호를 담는 요청 객체. 이름에 Token이 있지만 JWT가 아니다.
        UsernamePasswordAuthenticationToken token =
                UsernamePasswordAuthenticationToken.unauthenticated(
                        email,
                        request.password()
                );

        // token을 authenticate()의 인수로 전달한다. 성공하면 인증된 Authentication 객체를 반환받는다.
        // Manager는 직접 DB를 조회하지 않고 등록된 Provider에 검증을 위임한다.
        // 중단점: ProviderManager -> DaoAuthenticationProvider -> CustomUserDetailsService.
        // 실패하면 예외가 발생하므로 아래의 최근 로그인 시각 갱신은 실행되지 않는다.
        Authentication authentication = this.authenticationManager.authenticate(token);

        // 인증에 성공한 서버의 식별자로 회원을 다시 조회한다. 클라이언트가 보낸 UUID는 사용하지 않는다.
        // 제작지시서의 last_login_at 정책에 따라 현재 시각을 기록한다.
        UserEntity user = this.findActiveUser(authentication.getName());
        // JPA 변경 감지(Dirty Checking): @Transactional 안에서 조회한 Entity는 영속성 컨텍스트가 관리한다.
        // 관리 상태의 Entity 필드가 변경되면 JPA가 기존 상태와 비교하여 변경사항을 감지한다.
        // flush 시 UPDATE SQL을 실행하고 정상 commit 시 DB 변경을 확정한다(롤백 시 취소).
        // 따라서 여기서는 별도의 Repository.save()나 직접 UPDATE SQL 실행이 필요 없다.
        // 단순 new 객체나 관리가 종료된 Entity의 필드 변경만으로는 자동 갱신되지 않는다.
        user.recordSuccessfulLogin();

        // 인증 결과를 Controller로 반환한다. HTTP 응답에는 Authentication 자체를 보내지 않는다.
        return authentication;
    }

    // /me 전용 읽기 트랜잭션: 서버가 복원한 인증정보로 현재 회원의 UUID 및 프로필을 조회한다.
    @Transactional(readOnly = true)
    public UserResponse currentUser(String loginEmail) {
        UserEntity user = this.findActiveUser(loginEmail);
        // 기존 이메일 로그인의 응답은 유지한다. 소셜 계정은 이메일 없이 UUID로 식별한다.
        String responseEmail = loginEmail;
        if (loginEmail.startsWith("social:") && user.getEmail() == null) responseEmail = null;
        return new UserResponse(user.getId(), responseEmail, user.getDisplayName(),
                user.getProfileImageUrl(), user.getStatus(), user.getCreatedAt());
    }

    // 로그인 이메일 -> 인증정보에 연결된 회원 UUID -> UserEntity. 미등록/비활성 계정은 동일 오류로 처리한다.
    private UserEntity findActiveUser(String loginEmail) {
        UserEntity user;
        if (loginEmail != null && loginEmail.matches("social:[0-9a-fA-F-]{36}")) {
            UUID id;
            try {
                id = UUID.fromString(loginEmail.substring(7));
            } catch (IllegalArgumentException exception) {
                throw new BadCredentialsException("인증 회원을 찾을 수 없습니다.");
            }
            user = this.userRepository.findById(id).orElse(null);
        } else {
            UserCredentialEntity credential = this.userCredentialRepository.findByLoginEmail(loginEmail).orElse(null);
            if (credential == null) throw new BadCredentialsException("인증 회원을 찾을 수 없습니다.");
            user = this.userRepository.findById(credential.getUserId()).orElse(null);
        }
        if (user == null || user.getStatus() != UserStatus.ACTIVE) {
            throw new BadCredentialsException("인증 회원을 찾을 수 없습니다.");
        }
        return user;
    }
}

