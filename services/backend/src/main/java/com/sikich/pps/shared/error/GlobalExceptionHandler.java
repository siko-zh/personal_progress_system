package com.sikich.pps.shared.error;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import com.sikich.pps.identity.user.InvalidProfileDataException;
import com.sikich.pps.integrations.ai.AiProviderException;
import com.sikich.pps.planning.ai.InvalidProposalException;
import com.sikich.pps.planning.ai.ProposalExpiredException;
import com.sikich.pps.planning.ai.ProposalNotFoundException;
import com.sikich.pps.planning.ai.ProposalNotPendingException;
import com.sikich.pps.planning.ai.SuggestionNotFoundException;
import com.sikich.pps.planning.area.AreaNotFoundException;
import com.sikich.pps.planning.availability.AvailabilityNotFoundException;
import com.sikich.pps.planning.availability.InvalidAvailabilityException;
import com.sikich.pps.progress.InvalidProgressException;
import com.sikich.pps.planning.goal.GoalNotFoundException;
import com.sikich.pps.planning.goal.InvalidGoalDatesException;
import com.sikich.pps.planning.task.InvalidTaskDataException;
import com.sikich.pps.planning.task.TaskNotFoundException;
import com.sikich.pps.planning.schedule.InvalidScheduleWindowException;
import com.sikich.pps.planning.schedule.ScheduleWindowNotFoundException;
import com.sikich.pps.tracking.habit.HabitNotFoundException;
import com.sikich.pps.tracking.habit.InvalidHabitDataException;
import com.sikich.pps.tracking.habit.InvalidHabitEntryException;
import com.sikich.pps.tracking.worksession.InvalidSessionDataException;
import com.sikich.pps.tracking.worksession.SessionAlreadyActiveException;
import com.sikich.pps.tracking.worksession.SessionNotActiveException;
import com.sikich.pps.tracking.worksession.SessionNotFoundException;

@RestControllerAdvice
public class GlobalExceptionHandler {

	@ExceptionHandler(AiProviderException.class)
	@ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
	public ApiError handleAiProvider(AiProviderException exception) {
		return ApiError.of("ai_unavailable", "AI service is temporarily unavailable");
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ApiError handleNotReadable(HttpMessageNotReadableException exception) {
		return ApiError.of("invalid_request", "Request body is missing or malformed");
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ApiError handleValidation(MethodArgumentNotValidException exception) {		Map<String, String> fieldErrors = new LinkedHashMap<>();
		for (FieldError error : exception.getBindingResult().getFieldErrors()) {
			fieldErrors.putIfAbsent(error.getField(), error.getDefaultMessage());
		}
		return new ApiError("validation_failed", "Request validation failed", fieldErrors);
	}

	@ExceptionHandler(EmailAlreadyUsedException.class)
	@ResponseStatus(HttpStatus.CONFLICT)
	public ApiError handleEmailAlreadyUsed(EmailAlreadyUsedException exception) {
		return ApiError.of("email_already_used", exception.getMessage());
	}

	@ExceptionHandler(DataIntegrityViolationException.class)
	@ResponseStatus(HttpStatus.CONFLICT)
	public ApiError handleDataIntegrityViolation(DataIntegrityViolationException exception) {
		return ApiError.of("conflict", "Request conflicts with existing data");
	}

	@ExceptionHandler(InvalidRefreshTokenException.class)
	@ResponseStatus(HttpStatus.UNAUTHORIZED)
	public ApiError handleInvalidRefreshToken(InvalidRefreshTokenException exception) {
		return ApiError.of("invalid_refresh_token", exception.getMessage());
	}

	@ExceptionHandler(InvalidCredentialsException.class)
	@ResponseStatus(HttpStatus.UNAUTHORIZED)
	public ApiError handleInvalidCredentials(InvalidCredentialsException exception) {
		return ApiError.of("invalid_credentials", exception.getMessage());
	}

	@ExceptionHandler(InvalidTimezoneException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ApiError handleInvalidTimezone(InvalidTimezoneException exception) {
		return ApiError.of("invalid_timezone", exception.getMessage());
	}

	@ExceptionHandler(GoalNotFoundException.class)
	@ResponseStatus(HttpStatus.NOT_FOUND)
	public ApiError handleGoalNotFound(GoalNotFoundException exception) {
		return ApiError.of("goal_not_found", exception.getMessage());
	}

	@ExceptionHandler(InvalidGoalDatesException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ApiError handleInvalidGoalDates(InvalidGoalDatesException exception) {
		return ApiError.of("invalid_goal_dates", exception.getMessage());
	}

	@ExceptionHandler(TaskNotFoundException.class)
	@ResponseStatus(HttpStatus.NOT_FOUND)
	public ApiError handleTaskNotFound(TaskNotFoundException exception) {
		return ApiError.of("task_not_found", exception.getMessage());
	}

	@ExceptionHandler(InvalidTaskDataException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ApiError handleInvalidTaskData(InvalidTaskDataException exception) {
		return ApiError.of("invalid_task", exception.getMessage());
	}

	@ExceptionHandler(SessionAlreadyActiveException.class)
	@ResponseStatus(HttpStatus.CONFLICT)
	public ApiError handleSessionAlreadyActive(SessionAlreadyActiveException exception) {
		return ApiError.of("session_already_active", exception.getMessage());
	}

	@ExceptionHandler(SessionNotFoundException.class)
	@ResponseStatus(HttpStatus.NOT_FOUND)
	public ApiError handleSessionNotFound(SessionNotFoundException exception) {
		return ApiError.of("session_not_found", exception.getMessage());
	}

	@ExceptionHandler(SessionNotActiveException.class)
	@ResponseStatus(HttpStatus.CONFLICT)
	public ApiError handleSessionNotActive(SessionNotActiveException exception) {
		return ApiError.of("session_not_active", exception.getMessage());
	}

	@ExceptionHandler(InvalidSessionDataException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ApiError handleInvalidSessionData(InvalidSessionDataException exception) {
		return ApiError.of("invalid_session", exception.getMessage());
	}

	@ExceptionHandler(HabitNotFoundException.class)
	@ResponseStatus(HttpStatus.NOT_FOUND)
	public ApiError handleHabitNotFound(HabitNotFoundException exception) {
		return ApiError.of("habit_not_found", exception.getMessage());
	}

	@ExceptionHandler(InvalidHabitEntryException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ApiError handleInvalidHabitEntry(InvalidHabitEntryException exception) {
		return ApiError.of("invalid_entry", exception.getMessage());
	}

	@ExceptionHandler(InvalidHabitDataException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ApiError handleInvalidHabitData(InvalidHabitDataException exception) {
		return ApiError.of("invalid_habit", exception.getMessage());
	}

	@ExceptionHandler(ScheduleWindowNotFoundException.class)
	@ResponseStatus(HttpStatus.NOT_FOUND)
	public ApiError handleScheduleWindowNotFound(ScheduleWindowNotFoundException exception) {
		return ApiError.of("schedule_window_not_found", exception.getMessage());
	}

	@ExceptionHandler(InvalidScheduleWindowException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ApiError handleInvalidScheduleWindow(InvalidScheduleWindowException exception) {
		return ApiError.of("invalid_schedule_window", exception.getMessage());
	}

	@ExceptionHandler(UserNotFoundException.class)
	@ResponseStatus(HttpStatus.NOT_FOUND)
	public ApiError handleUserNotFound(UserNotFoundException exception) {
		return ApiError.of("user_not_found", exception.getMessage());
	}

	@ExceptionHandler(InvalidProfileDataException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ApiError handleInvalidProfileData(InvalidProfileDataException exception) {
		return ApiError.of("invalid_profile", exception.getMessage());
	}

	@ExceptionHandler(InvalidProposalException.class)
	@ResponseStatus(HttpStatus.UNPROCESSABLE_ENTITY)
	public ApiError handleInvalidProposal(InvalidProposalException exception) {
		return ApiError.of("invalid_proposal", exception.getMessage());
	}

	@ExceptionHandler(ProposalNotFoundException.class)
	@ResponseStatus(HttpStatus.NOT_FOUND)
	public ApiError handleProposalNotFound(ProposalNotFoundException exception) {
		return ApiError.of("proposal_not_found", exception.getMessage());
	}

	@ExceptionHandler(ProposalNotPendingException.class)
	@ResponseStatus(HttpStatus.CONFLICT)
	public ApiError handleProposalNotPending(ProposalNotPendingException exception) {
		return ApiError.of("proposal_not_pending", exception.getMessage());
	}

	@ExceptionHandler(ProposalExpiredException.class)
	@ResponseStatus(HttpStatus.GONE)
	public ApiError handleProposalExpired(ProposalExpiredException exception) {
		return ApiError.of("proposal_expired", exception.getMessage());
	}

	@ExceptionHandler(SuggestionNotFoundException.class)
	@ResponseStatus(HttpStatus.NOT_FOUND)
	public ApiError handleSuggestionNotFound(SuggestionNotFoundException exception) {
		return ApiError.of("suggestion_not_found", exception.getMessage());
	}

	@ExceptionHandler(AvailabilityNotFoundException.class)
	@ResponseStatus(HttpStatus.NOT_FOUND)
	public ApiError handleAvailabilityNotFound(AvailabilityNotFoundException exception) {
		return ApiError.of("availability_not_found", exception.getMessage());
	}

	@ExceptionHandler(AreaNotFoundException.class)
	@ResponseStatus(HttpStatus.NOT_FOUND)
	public ApiError handleAreaNotFound(AreaNotFoundException exception) {
		return ApiError.of("area_not_found", exception.getMessage());
	}

	@ExceptionHandler(InvalidAvailabilityException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ApiError handleInvalidAvailability(InvalidAvailabilityException exception) {
		return ApiError.of("invalid_availability", exception.getMessage());
	}

	@ExceptionHandler(InvalidProgressException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ApiError handleInvalidProgress(InvalidProgressException exception) {
		return ApiError.of("invalid_progress", exception.getMessage());
	}
}
