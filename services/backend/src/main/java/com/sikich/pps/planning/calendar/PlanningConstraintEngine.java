package com.sikich.pps.planning.calendar;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.sikich.pps.planning.availability.AvailabilityKind;
import com.sikich.pps.planning.availability.AvailabilityRule;
import com.sikich.pps.planning.availability.FixedCommitment;
import com.sikich.pps.planning.task.Task;

@Component
public class PlanningConstraintEngine {

	public List<PlanningWindow> freeWindows(LocalDate date, ZoneId zone,
			List<AvailabilityRule> rules, List<FixedCommitment> commitments,
			List<Task> scheduledTasks, UUID excludedTaskId) {
		int weekday = date.getDayOfWeek().getValue();
		List<Interval> available = rules.stream()
				.filter(AvailabilityRule::isActive)
				.filter(rule -> rule.getDayOfWeek() == weekday)
				.filter(rule -> rule.getKind() != AvailabilityKind.AVOID)
				.map(rule -> new Interval(rule.getStartTime(), rule.getEndTime()))
				.toList();
		List<Interval> preferred = rules.stream()
				.filter(AvailabilityRule::isActive)
				.filter(rule -> rule.getDayOfWeek() == weekday)
				.filter(rule -> rule.getKind() == AvailabilityKind.PREFERRED)
				.map(rule -> new Interval(rule.getStartTime(), rule.getEndTime()))
				.toList();
		List<Interval> blockers = new ArrayList<>();
		rules.stream()
				.filter(AvailabilityRule::isActive)
				.filter(rule -> rule.getDayOfWeek() == weekday)
				.filter(rule -> rule.getKind() == AvailabilityKind.AVOID)
				.map(rule -> new Interval(rule.getStartTime(), rule.getEndTime()))
				.forEach(blockers::add);
		commitments.stream()
				.filter(commitment -> applies(commitment, date, weekday))
				.map(commitment -> new Interval(commitment.getStartTime(), commitment.getEndTime()))
				.forEach(blockers::add);

		Instant dayStart = date.atStartOfDay(zone).toInstant();
		Instant dayEnd = date.plusDays(1).atStartOfDay(zone).toInstant();
		for (Task task : scheduledTasks) {
			if (task.getScheduledStart() == null || task.getId().equals(excludedTaskId)) {
				continue;
			}
			Instant end = task.getScheduledEnd() != null
					? task.getScheduledEnd()
					: task.getScheduledStart().plusSeconds(60L * defaultDuration(task));
			Interval clipped = clip(task.getScheduledStart(), end, dayStart, dayEnd, zone);
			if (clipped != null) {
				blockers.add(clipped);
			}
		}

		return annotatePreference(date, subtractAll(available, blockers), preferred);
	}

	public boolean canPlace(LocalDate date, LocalTime start, LocalTime end, ZoneId zone,
			List<AvailabilityRule> rules, List<FixedCommitment> commitments,
			List<Task> scheduledTasks, UUID excludedTaskId) {
		if (!end.isAfter(start)) {
			return false;
		}
		return freeWindows(date, zone, rules, commitments, scheduledTasks, excludedTaskId).stream()
				.anyMatch(window -> !start.isBefore(window.startTime()) && !end.isAfter(window.endTime()));
	}

	private int defaultDuration(Task task) {
		return task.getEstimatedMinutes() != null ? task.getEstimatedMinutes() : 60;
	}

	private boolean applies(FixedCommitment commitment, LocalDate date, int weekday) {
		return commitment.getDate() != null
				? commitment.getDate().equals(date)
				: commitment.getDayOfWeek() != null && commitment.getDayOfWeek() == weekday;
	}

	private Interval clip(Instant start, Instant end, Instant dayStart, Instant dayEnd, ZoneId zone) {
		Instant clippedStart = start.isBefore(dayStart) ? dayStart : start;
		Instant clippedEnd = end.isAfter(dayEnd) ? dayEnd : end;
		if (!clippedEnd.isAfter(clippedStart)) {
			return null;
		}
		return new Interval(clippedStart.atZone(zone).toLocalTime(), clippedEnd.atZone(zone).toLocalTime());
	}

	private boolean containedIn(Interval interval, List<Interval> preferred) {
		return preferred.stream().anyMatch(window -> !interval.start().isBefore(window.start())
				&& !interval.end().isAfter(window.end()));
	}

	private List<PlanningWindow> annotatePreference(LocalDate date, List<Interval> free,
			List<Interval> preferred) {
		List<PlanningWindow> result = new ArrayList<>();
		for (Interval interval : free) {
			List<LocalTime> boundaries = new ArrayList<>();
			boundaries.add(interval.start());
			boundaries.add(interval.end());
			for (Interval preference : preferred) {
				if (preference.start().isAfter(interval.start()) && preference.start().isBefore(interval.end())) {
					boundaries.add(preference.start());
				}
				if (preference.end().isAfter(interval.start()) && preference.end().isBefore(interval.end())) {
					boundaries.add(preference.end());
				}
			}
			List<LocalTime> sorted = boundaries.stream().distinct().sorted().toList();
			for (int index = 0; index < sorted.size() - 1; index++) {
				Interval segment = new Interval(sorted.get(index), sorted.get(index + 1));
				result.add(new PlanningWindow(date, segment.start(), segment.end(),
						containedIn(segment, preferred)));
			}
		}
		return result.stream().sorted(Comparator.comparing(PlanningWindow::startTime)).toList();
	}

	private List<Interval> subtractAll(List<Interval> base, List<Interval> blockers) {
		List<Interval> result = new ArrayList<>(base);
		for (Interval blocker : blockers) {
			List<Interval> next = new ArrayList<>();
			for (Interval interval : result) {
				next.addAll(subtract(interval, blocker));
			}
			result = next;
		}
		return merge(result);
	}

	private List<Interval> subtract(Interval interval, Interval blocker) {
		if (!blocker.start().isBefore(interval.end()) || !interval.start().isBefore(blocker.end())) {
			return List.of(interval);
		}
		List<Interval> result = new ArrayList<>();
		if (interval.start().isBefore(blocker.start())) {
			result.add(new Interval(interval.start(), blocker.start()));
		}
		if (blocker.end().isBefore(interval.end())) {
			result.add(new Interval(blocker.end(), interval.end()));
		}
		return result;
	}

	private List<Interval> merge(List<Interval> intervals) {
		List<Interval> sorted = intervals.stream().sorted(Comparator.comparing(Interval::start)).toList();
		List<Interval> merged = new ArrayList<>();
		for (Interval interval : sorted) {
			if (merged.isEmpty() || interval.start().isAfter(merged.getLast().end())) {
				merged.add(interval);
			}
			else if (interval.end().isAfter(merged.getLast().end())) {
				Interval previous = merged.removeLast();
				merged.add(new Interval(previous.start(), interval.end()));
			}
		}
		return merged;
	}

	private record Interval(LocalTime start, LocalTime end) {
	}
}
