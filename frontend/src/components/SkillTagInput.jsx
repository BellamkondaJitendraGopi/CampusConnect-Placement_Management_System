import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Tag, X } from 'lucide-react';

const PRESET_SKILLS = [
  'Java',
  'Spring Boot',
  'Spring Security',
  'React',
  'JavaScript',
  'TypeScript',
  'Node.js',
  'Python',
  'C',
  'C++',
  'SQL',
  'MySQL',
  'PostgreSQL',
  'MongoDB',
  'REST APIs',
  'Microservices',
  'Docker',
  'Kubernetes',
  'AWS',
  'Git',
  'GitHub',
  'Jenkins',
  'Linux',
  'HTML/CSS',
  'Bootstrap',
  'Tailwind CSS',
  'Data Structures',
  'Algorithms',
  'System Design',
  'Machine Learning',
];

export default function SkillTagInput({
  value = '',
  onChange,
  placeholder = 'Type a skill and press Enter or pick from list...',
  maxLength = 500,
  disabled = false,
}) {
  const [input, setInput] = useState('');
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const inputRef = useRef(null);

  const tags = useMemo(() => {
    const seen = new Set();
    const unique = [];

    for (const rawPart of String(value || '').split(',')) {
      const cleaned = rawPart.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(cleaned);
      }
    }

    return unique;
  }, [value]);

  const emitChange = (nextTags) => {
    if (typeof onChange === 'function') {
      onChange(nextTags.join(', '));
    }
  };

  const commitTagsFromRaw = (raw) => {
    if (disabled) return;

    const candidates = String(raw || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    if (candidates.length === 0) {
      setInput('');
      return;
    }

    const next = [...tags];
    const seen = new Set(next.map((t) => t.toLowerCase()));

    for (const candidate of candidates) {
      const normalized = candidate.slice(0, 60);
      const key = normalized.toLowerCase();
      if (seen.has(key)) continue;

      const prospective = [...next, normalized].join(', ');
      if (maxLength && prospective.length > maxLength) {
        break;
      }

      seen.add(key);
      next.push(normalized);
    }

    if (next.length !== tags.length) {
      emitChange(next);
    }

    setInput('');
  };

  const removeTag = (target) => {
    if (disabled) return;
    const next = tags.filter((t) => t !== target);
    emitChange(next);
  };

  useEffect(() => {
    const handleOutside = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = input.trim().toLowerCase();
    return PRESET_SKILLS.filter(
      (skill) =>
        !tags.some((t) => t.toLowerCase() === skill.toLowerCase()) &&
        (!q || skill.toLowerCase().includes(q))
    ).slice(0, 8);
  }, [input, tags]);

  const trimmedInput = input.trim();
  const exactPresetMatch = PRESET_SKILLS.some(
    (s) => s.toLowerCase() === trimmedInput.toLowerCase()
  );
  const alreadyAdded = tags.some(
    (t) => t.toLowerCase() === trimmedInput.toLowerCase()
  );

  const handleInputChange = (e) => {
    const nextVal = e.target.value;
    if (nextVal.includes(',')) {
      const parts = nextVal.split(',');
      const trailing = parts.pop() || '';
      if (parts.some((p) => p.trim())) {
        commitTagsFromRaw(parts.join(','));
      }
      setInput(trailing);
    } else {
      setInput(nextVal);
    }
    setOpen(true);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (trimmedInput) {
        commitTagsFromRaw(trimmedInput);
      }
    } else if (e.key === 'Backspace' && !input && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const handleBlur = (e) => {
    if (boxRef.current && !boxRef.current.contains(e.relatedTarget)) {
      if (trimmedInput) {
        commitTagsFromRaw(trimmedInput);
      }
      setOpen(false);
    }
  };

  return (
    <div className="position-relative" ref={boxRef} onBlur={handleBlur}>
      <div
        className="cc-skill-box"
        onClick={() => {
          if (!disabled) {
            setOpen(true);
            inputRef.current?.focus();
          }
        }}
      >
        {tags.map((tag) => (
          <span key={tag} className="cc-skill-pill">
            <Tag size={11} className="text-primary" />
            <span>{tag}</span>
            {!disabled && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeTag(tag);
                }}
                className="btn p-0 border-0 text-muted d-inline-flex align-items-center"
                aria-label={`Remove ${tag}`}
              >
                <X size={13} />
              </button>
            )}
          </span>
        ))}

        <input
          ref={inputRef}
          type="text"
          className="cc-skill-input-bare"
          placeholder={tags.length === 0 ? placeholder : 'Add more...'}
          value={input}
          disabled={disabled}
          aria-label="Add skill tag"
          onFocus={() => setOpen(true)}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
        />
      </div>

      {!disabled &&
        open &&
        (suggestions.length > 0 ||
          (trimmedInput && !exactPresetMatch && !alreadyAdded)) && (
          <div
            className="list-group position-absolute w-100 shadow-lg mt-1 rounded-3 overflow-hidden"
            style={{ zIndex: 1090, maxHeight: '220px', overflowY: 'auto' }}
          >
            {trimmedInput && !exactPresetMatch && !alreadyAdded && (
              <button
                type="button"
                className="list-group-item list-group-item-action small py-2 d-flex align-items-center gap-2 text-primary fw-semibold"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => commitTagsFromRaw(trimmedInput)}
              >
                <Plus size={14} />
                <span>Add custom skill &ldquo;{trimmedInput}&rdquo;</span>
              </button>
            )}

            {suggestions.map((skill) => (
              <button
                key={skill}
                type="button"
                className="list-group-item list-group-item-action small py-2 d-flex align-items-center justify-content-between"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => commitTagsFromRaw(skill)}
              >
                <span>{skill}</span>
                <span
                  className="badge bg-body-secondary text-body-secondary border"
                  style={{ fontSize: '0.68rem' }}
                >
                  + Tag
                </span>
              </button>
            ))}
          </div>
        )}
    </div>
  );
}