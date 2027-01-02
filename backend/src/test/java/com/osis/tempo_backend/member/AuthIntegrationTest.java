package com.osis.tempo_backend.member;

import com.osis.tempo_backend.member.service.AuthService;
import com.osis.tempo_backend.member.social.SocialAccountService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import static org.junit.jupiter.api.Assertions.*;

// CI의 폐기 가능한 별도 PostgreSQL DB에서만 실행. 실제 HTTP 쿠키 및 CSRF를 사용한다.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@EnabledIfEnvironmentVariable(named = "TEMPO_AUTH_INTEGRATION_TEST", matches = "true")
class AuthIntegrationTest {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired SocialAccountService social;
    @Autowired AuthService auth;

    @Test
    void registerLoginRestoreLogoutAndSocialIdentity() throws Exception {
        CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        HttpClient browser = HttpClient.newBuilder().cookieHandler(cookies).build();
        String email = UUID.randomUUID() + "@example.test";
        String password = "TestPassword123!";
        String register = "{\"email\":\"" + email + "\",\"password\":\"" + password + "\",\"displayName\":\"Tempo test\"}";
        String login = "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}";
        assertEquals(401, this.get(browser, "/api/auth/me").statusCode());
        assertEquals(401, this.get(browser, "/api/explorer").statusCode());
        assertEquals(403, this.post(browser, "/api/auth/register", register, null).statusCode());
        String token = this.csrf(browser);
        assertEquals(201, this.post(browser, "/api/auth/register", register, token).statusCode());
        assertEquals(1, this.jdbc.queryForObject("SELECT count(*) FROM users WHERE email=?", Integer.class, email));
        UUID id = this.jdbc.queryForObject("SELECT id FROM users WHERE email=?", UUID.class, email);
        assertEquals(1, this.jdbc.queryForObject("SELECT count(*) FROM user_settings WHERE user_id=?", Integer.class, id));
        String hash = this.jdbc.queryForObject("SELECT password_hash FROM user_credentials WHERE user_id=?", String.class, id);
        assertNotEquals(password, hash);
        assertTrue(hash.startsWith("{bcrypt}"));
        assertEquals(400, this.post(browser, "/api/auth/register", register, this.csrf(browser)).statusCode());
        String oldSession = cookies.getCookieStore().getCookies().getFirst().getValue();
        assertEquals(204, this.post(browser, "/api/auth/login", login, this.csrf(browser)).statusCode());
        assertNotEquals(oldSession, cookies.getCookieStore().getCookies().getFirst().getValue());
        HttpResponse<String> me = this.get(browser, "/api/auth/me");
        assertEquals(200, me.statusCode());
        assertTrue(me.body().contains(id.toString()));
        assertEquals(200, this.get(browser, "/api/explorer").statusCode());
        assertNotNull(this.jdbc.queryForObject("SELECT last_login_at FROM users WHERE id=?", java.time.OffsetDateTime.class, id));
        assertEquals(204, this.post(browser, "/api/auth/logout", "{}", this.csrf(browser)).statusCode());
        assertEquals(401, this.get(browser, "/api/auth/me").statusCode());
        String subject = UUID.randomUUID().toString();
        UUID socialId = this.social.signIn("google", subject, "test social");
        assertEquals(socialId, this.social.signIn("google", subject, "test social"));
        assertNotEquals(id, socialId);
        assertNotEquals(socialId, this.social.signIn("naver", subject, "test social"));
        assertEquals(socialId, this.auth.currentUser("social:" + socialId).id());
        assertEquals(0, this.jdbc.queryForObject("SELECT count(*) FROM user_credentials WHERE user_id=?", Integer.class, socialId));
    }

    @Test
    void workspaceDataIsEmptyInitiallyAndPersistsOnlyForOwner() throws Exception {
        HttpClient first = this.newBrowser();
        HttpClient other = this.newBrowser();
        this.registerAndLogin(first);
        this.registerAndLogin(other);
        assertEquals("[]", this.get(first,"/api/explorer").body());
        assertEquals(200,this.get(first,"/api/workspace/settings").statusCode());
        assertEquals(200,this.get(first,"/api/workspace/preferences").statusCode());
        HttpResponse<String> created=this.post(first,"/api/explorer","{\"type\":\"MOMENT\",\"name\":\"공부\"}",this.csrf(first));
        assertEquals(201,created.statusCode());
        Matcher matcher=Pattern.compile("\\\"id\\\"\\s*:\\s*\\\"([^\\\"]+)\\\"").matcher(created.body());
        assertTrue(matcher.find());
        String moment=matcher.group(1);
        String path="/api/workspace/moments/"+moment;
        assertEquals(200,this.get(first,path).statusCode());
        assertEquals(404,this.get(other,path).statusCode());
        String document="""
                {"revision":0,"layout":"{}","templates":[
                {"id":"calendar-1","type":"calendar","x":0,"y":0,"width":12,"height":80,"settings":"{}","entries":[{"date":"2027-01-02","id":"b0e74d55-0352-4250-b5d0-e8827c6fd88b","memo":"시험"}],"columns":[],"rows":[]},
                {"id":"databox-1","type":"databox","x":12,"y":0,"width":12,"height":80,"settings":"{}","entries":[],"columns":["과목"],"rows":[{"id":"b0e74d55-0352-4250-b5d0-e8827c6fd88c","date":"2027-01-02","values":"[false,123]"}]}]}
                """;
        assertEquals(403,this.put(first,path,document,null).statusCode());
        assertEquals(404,this.put(other,path,document,this.csrf(other)).statusCode());
        assertEquals(200,this.put(first,path,document,this.csrf(first)).statusCode());
        assertEquals(409,this.put(first,path,document,this.csrf(first)).statusCode());
        String saved=this.get(first,path).body();
        assertTrue(saved.contains("시험"));
        assertTrue(saved.contains("과목"));
        assertTrue(saved.contains("123"));
        assertEquals(2,this.jdbc.queryForObject("SELECT count(*) FROM template_instances WHERE moment_id=?",Integer.class,UUID.fromString(moment)));
        assertEquals(1,this.jdbc.queryForObject("SELECT count(*) FROM calendar_entries WHERE moment_id=?",Integer.class,UUID.fromString(moment)));
        assertEquals(1,this.jdbc.queryForObject("SELECT count(*) FROM databox_rows WHERE moment_id=?",Integer.class,UUID.fromString(moment)));
        assertEquals("[]",this.get(other,"/api/explorer").body());
        assertEquals(204,this.put(first,"/api/workspace/preferences","{\"preferences\":\"{\\\"quick\\\":false}\"}",this.csrf(first)).statusCode());
        assertTrue(this.get(first,"/api/workspace/preferences").body().contains("quick"));
        assertFalse(this.get(other,"/api/workspace/preferences").body().contains("quick"));
    }

    private HttpClient newBrowser() {
        return HttpClient.newBuilder().cookieHandler(new CookieManager(null,CookiePolicy.ACCEPT_ALL)).build();
    }

    private void registerAndLogin(HttpClient client) throws Exception {
        String email=UUID.randomUUID()+"@example.test";
        String password="TestPassword123!";
        assertEquals(201,this.post(client,"/api/auth/register","{\"email\":\""+email+"\",\"password\":\""+password+"\",\"displayName\":\"Workspace test\"}",this.csrf(client)).statusCode());
        assertEquals(204,this.post(client,"/api/auth/login","{\"email\":\""+email+"\",\"password\":\""+password+"\"}",this.csrf(client)).statusCode());
    }

    private HttpResponse<String> put(HttpClient client,String path,String json,String token) throws Exception {
        HttpRequest.Builder request=HttpRequest.newBuilder(this.uri(path)).header("Content-Type","application/json").PUT(HttpRequest.BodyPublishers.ofString(json));
        if(token!=null)request.header("X-CSRF-TOKEN",token);
        return client.send(request.build(),HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> get(HttpClient client, String path) throws Exception {
        return client.send(HttpRequest.newBuilder(this.uri(path)).GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> post(HttpClient client, String path, String json, String csrf) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder(this.uri(path))
                .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(json));
        if (csrf != null) request.header("X-CSRF-TOKEN", csrf);
        return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private String csrf(HttpClient client) throws Exception {
        HttpResponse<String> response = this.get(client, "/api/auth/csrf");
        assertEquals(200, response.statusCode());
        Matcher token = Pattern.compile("\"token\"\\s*:\\s*\"([^\"]+)\"").matcher(response.body());
        assertTrue(token.find());
        return token.group(1);
    }

    private URI uri(String path) {
        return URI.create("http://127.0.0.1:" + this.port + path);
    }
}
