import { useState } from 'react';
import { CATEGORIES, PRIORITIES } from '../../lib/constants';
import { Button } from '../ui/Button';
import { Input, Select, Textarea } from '../ui/FormField';

const EMPTY = { title: '', description: '', category: 'general', priority: 'medium' };

function validate({ title, description }) {
  const errors = {};
  if (title.trim().length < 5) errors.title = 'Title must be at least 5 characters';
  if (title.trim().length > 150) errors.title = 'Title must be at most 150 characters';
  if (description.trim().length < 10) errors.description = 'Description must be at least 10 characters';
  if (description.trim().length > 5000) errors.description = 'Description must be at most 5000 characters';
  return errors;
}

export function TicketForm({ initialValues = EMPTY, submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState({ ...EMPTY, ...initialValues });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validate(form);
    if (Object.keys(nextErrors).length) return setErrors(nextErrors);

    setSubmitting(true);
    try {
      await onSubmit({
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        priority: form.priority,
      });
    } catch (error) {
      setErrors(error.fieldErrors?.() || {});
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Input
        label="Subject"
        value={form.title}
        onChange={update('title')}
        error={errors.title}
        placeholder="Briefly summarize the issue"
        maxLength={150}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Select label="Category" value={form.category} onChange={update('category')} options={CATEGORIES} />
        <Select label="Priority" value={form.priority} onChange={update('priority')} options={PRIORITIES} />
      </div>
      <Textarea
        label="Description"
        rows={7}
        value={form.description}
        onChange={update('description')}
        error={errors.description}
        hint={`${form.description.trim().length}/5000 · Include steps to reproduce, expected and actual behavior.`}
        placeholder="Describe the problem in detail..."
      />
      <div className="flex justify-end gap-2 pt-2">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
