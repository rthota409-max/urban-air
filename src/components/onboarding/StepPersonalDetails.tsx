import { useState } from 'react';
import { AGE_MAX, AGE_MIN } from '../../constants/onboardingOptions';
import { validateAge, validateFullName } from '../../utils/validation';
import { OutlinedInput } from '../ui/OutlinedInput';

interface StepPersonalDetailsProps {
  fullName: string;
  age: string;
  onChangeFullName: (value: string) => void;
  onChangeAge: (value: string) => void;
}

export function StepPersonalDetails({
  fullName,
  age,
  onChangeFullName,
  onChangeAge,
}: StepPersonalDetailsProps) {
  const [touchedName, setTouchedName] = useState(false);
  const [touchedAge, setTouchedAge] = useState(false);

  const nameError = touchedName ? validateFullName(fullName) : null;
  const ageError = touchedAge ? validateAge(age) : null;

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-[22px] font-medium leading-7 tracking-[-0.01em] text-[#1F1F1F]">
          Tell us a little about yourself
        </h1>
        <p className="text-sm leading-5 text-[#444746]">
          Your name and age help calibrate respiratory sensitivity thresholds.
        </p>
      </div>

      <div className="space-y-4">
        <OutlinedInput
          id="onboarding-full-name"
          label="Full Name"
          type="text"
          autoComplete="name"
          placeholder="e.g., Priya Sharma"
          value={fullName}
          onChange={(e) => onChangeFullName(e.target.value)}
          onBlur={() => setTouchedName(true)}
          error={nameError}
          required
        />

        <OutlinedInput
          id="onboarding-age"
          label="Age"
          type="number"
          inputMode="numeric"
          min={AGE_MIN}
          max={AGE_MAX}
          placeholder={`Between ${AGE_MIN} and ${AGE_MAX}`}
          value={age}
          onChange={(e) => onChangeAge(e.target.value)}
          onBlur={() => setTouchedAge(true)}
          error={ageError}
          required
        />
      </div>
    </div>
  );
}
