"use client";

import { useState, type FormEvent } from "react";
import dayjs from "dayjs";
import { createEvent, deleteEvent, updateEvent } from "@/app/actions/events";
import type { Event, RepeatRule } from "@/types/database";
import {
  DEFAULT_EVENT_COLOR,
  EVENT_COLORS,
  type EventColor,
} from "@/lib/event-colors";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface EventFormModalProps {
  initialStart: Date;
  initialEnd: Date;
  initialEvent?: Event;
  onClose: () => void;
  onSaved: () => void;
}

export default function EventFormModal({
  initialStart,
  initialEnd,
  initialEvent,
  onClose,
  onSaved,
}: EventFormModalProps) {
  const isEditing = !!initialEvent;
  const [title, setTitle] = useState(initialEvent?.title ?? "");
  const [description, setDescription] = useState(
    initialEvent?.description ?? "",
  );
  const [allDay, setAllDay] = useState(initialEvent?.all_day ?? false);
  const [color, setColor] = useState<EventColor>(
    initialEvent?.color ?? DEFAULT_EVENT_COLOR,
  );
  const [startInput, setStartInput] = useState(
    dayjs(initialEvent?.start_time ?? initialStart).format("YYYY-MM-DDTHH:mm"),
  );
  const [endInput, setEndInput] = useState(
    dayjs(initialEvent?.end_time ?? initialEnd).format("YYYY-MM-DDTHH:mm"),
  );
  const [repeatRule, setRepeatRule] = useState<RepeatRule>(
    initialEvent?.repeat_rule ?? "none",
  );
  const [repeatInterval, setRepeatInterval] = useState(
    initialEvent?.repeat_interval ?? 2,
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setErrorMessage("");
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        start_time: new Date(startInput).toISOString(),
        end_time: endInput ? new Date(endInput).toISOString() : null,
        all_day: allDay,
        color,
        repeat_rule: repeatRule,
        repeat_interval: repeatRule === "every_n_days" ? repeatInterval : null,
      };
      if (isEditing) {
        await updateEvent(initialEvent.id, payload);
      } else {
        await createEvent(payload);
      }
      onSaved();
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save event",
      );
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!initialEvent) return;
    if (!confirm(`Delete "${initialEvent.title}"?`)) return;
    setSubmitting(true);
    setErrorMessage("");
    try {
      await deleteEvent(initialEvent.id);
      onSaved();
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to delete event",
      );
      setSubmitting(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit event" : "Add event"}</DialogTitle>
          {isEditing && initialEvent.repeat_rule !== "none" && (
            <DialogDescription>
              This is a repeating event — changes and deletion apply to the
              whole series.
            </DialogDescription>
          )}
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="event-title">Title</Label>
            <Input
              id="event-title"
              required
              placeholder="Event title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="event-description">Description</Label>
            <Textarea
              id="event-description"
              placeholder="Optional details"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label>Color</Label>
            <div className="flex flex-wrap gap-2">
              {EVENT_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setColor(c.value)}
                  aria-label={c.label}
                  aria-pressed={color === c.value}
                  title={c.label}
                  className={cn(
                    "size-7 rounded-full transition-transform",
                    color === c.value
                      ? "ring-2 ring-foreground ring-offset-2"
                      : "hover:scale-110",
                  )}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={allDay}
              onCheckedChange={(v) => setAllDay(v === true)}
            />
            All day
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="event-start">Start</Label>
              <Input
                id="event-start"
                type={allDay ? "date" : "datetime-local"}
                required
                value={allDay ? startInput.slice(0, 10) : startInput}
                onChange={(e) =>
                  setStartInput(
                    allDay ? `${e.target.value}T00:00` : e.target.value,
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-end">End</Label>
              <Input
                id="event-end"
                type={allDay ? "date" : "datetime-local"}
                value={allDay ? endInput.slice(0, 10) : endInput}
                onChange={(e) =>
                  setEndInput(
                    allDay ? `${e.target.value}T00:00` : e.target.value,
                  )
                }
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Repeat</Label>
              <Select
                value={repeatRule}
                onValueChange={(v) => setRepeatRule(v as RepeatRule)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Does not repeat</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekdays">Weekdays (Mon-Fri)</SelectItem>
                  <SelectItem value="every_n_days">Every N days</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {repeatRule === "every_n_days" && (
              <div className="space-y-1.5">
                <Label htmlFor="event-interval">Every how many days?</Label>
                <Input
                  id="event-interval"
                  type="number"
                  min={2}
                  value={repeatInterval}
                  onChange={(e) => setRepeatInterval(Number(e.target.value))}
                />
              </div>
            )}
          </div>

          {errorMessage && (
            <p className="text-sm text-destructive">{errorMessage}</p>
          )}

          <DialogFooter className="gap-2 sm:justify-between">
            {isEditing ? (
              <Button
                type="button"
                variant="ghost"
                onClick={handleDelete}
                disabled={submitting}
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : isEditing ? "Save" : "Add event"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
