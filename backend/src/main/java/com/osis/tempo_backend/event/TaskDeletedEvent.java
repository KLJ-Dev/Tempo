package com.osis.tempo_backend.event;

import java.util.UUID;

// 삭제된 Task의 ID만 전달한다. ScheduleService는 연결을 해제한다.
public record TaskDeletedEvent(UUID taskId) {
}
