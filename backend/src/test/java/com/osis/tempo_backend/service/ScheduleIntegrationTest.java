package com.osis.tempo_backend.service;

import com.osis.tempo_backend.dto.ScheduleRequest;
import com.osis.tempo_backend.dto.TaskRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertNull;

@SpringBootTest
class ScheduleIntegrationTest {
    @Autowired
    private TaskService tasks;

    @Autowired
    private ScheduleService schedules;

    @Test
    void actualSpringEventDetachesScheduleOnTaskDeletion() {
        TaskRequest task = new TaskRequest();
        task.setContent("이벤트 테스트");
        UUID taskId = tasks.createTask(task).getId();
        ScheduleRequest schedule = new ScheduleRequest();
        schedule.setContent("연결 일정");
        schedule.setTaskId(taskId);
        UUID scheduleId = schedules.createSchedule(schedule).getId();
        try {
            tasks.deleteTask(taskId);
            assertNull(schedules.getSchedule(scheduleId).getTaskId());
        } finally {
            schedules.deleteSchedule(scheduleId);
        }
    }
}
