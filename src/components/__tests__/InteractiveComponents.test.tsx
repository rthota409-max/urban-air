import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NONE_HEALTH_OPTION } from '../../constants/onboardingOptions';
import type { WaqiData } from '../../types/aqi';
import type { UserProfile } from '../../types/profile';
import { AiChatCard } from '../aqi/AiChatCard';
import { NearbyHospitalsSection } from '../hospitals/NearbyHospitalsSection';
import { ProfileModal } from '../profile/ProfileModal';

vi.mock('../../services/geminiChatService', async () => {
  const actual = await vi.importActual<
    typeof import('../../services/geminiChatService')
  >('../../services/geminiChatService');
  return {
    ...actual,
    streamUrbanAirChatMessage: vi.fn(
      async (
        _history,
        _text,
        _aqi,
        _profile,
        _std,
        _win,
        _hosp,
        onChunk: (s: string) => void
      ) => {
        onChunk('Air is **Good** in Mysuru today.');
        return 'Air is **Good** in Mysuru today.';
      }
    ),
  };
});

vi.mock('../../services/geoapifyService', async () => {
  const actual = await vi.importActual<
    typeof import('../../services/geoapifyService')
  >('../../services/geoapifyService');
  return {
    ...actual,
    getGeoapifyApiKey: () => '',
  };
});

function makeProfile(): UserProfile {
  const now = new Date().toISOString();
  return {
    id: 'user-int',
    fullName: 'Riya Sharma',
    age: 29,
    profession: 'Office / Indoor Worker',
    maritalStatus: 'Single',
    hasChildren: 'No',
    commuteMode: 'Car / Cab',
    outdoorSports: null,
    hasAirPurifier: 'No',
    healthSensitivities: [NONE_HEALTH_OPTION],
    location: {
      preference: 'while_using',
      status: 'granted',
      coordinates: { latitude: 12.305, longitude: 76.655, capturedAt: now },
      city: 'Mysuru',
      stationName: 'Hebbal 1st Stage, Mysuru',
    },
    createdAt: now,
    updatedAt: now,
  };
}

function makeAqiData(): WaqiData {
  return {
    aqi: 42,
    idx: 12439,
    attributions: [],
    dominentpol: 'pm25',
    city: {
      geo: [12.305, 76.655],
      name: 'Hebbal 1st Stage, Mysuru',
      url: 'https://aqicn.org',
    },
    time: {
      s: '2026-11-28 12:00:00',
      tz: '+05:30',
      v: 42,
      iso: new Date().toISOString(),
    },
    iaqi: { pm25: { v: 42 }, t: { v: 25 }, h: { v: 65 }, w: { v: 3.4 } },
  };
}

describe('Interactive component flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('ProfileModal opens, validates invalid age in edit mode, saves, and closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSave = vi.fn();

    render(
      <ProfileModal
        profile={makeProfile()}
        isOpen={true}
        onClose={onClose}
        onSave={onSave}
        onResetProfile={vi.fn()}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Edit/i }));

    const ageInput = screen.getByLabelText(/Age/i);
    await user.clear(ageInput);
    await user.type(ageInput, '200');
    expect(screen.getByText(/valid age/i)).toBeInTheDocument();

    await user.clear(ageInput);
    await user.type(ageInput, '31');
    await user.click(screen.getByRole('button', { name: /Save Changes/i }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect((onSave.mock.calls[0][0] as UserProfile).age).toBe(31);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('AiChatCard sends a question, streams reply, and supports New chat', async () => {
    const user = userEvent.setup();
    render(
      <AiChatCard
        aqiData={makeAqiData()}
        profile={makeProfile()}
        aqiStandard="us_epa"
        bestWindow={null}
        nearestHospital={null}
      />
    );

    const input = screen.getByPlaceholderText(/Ask Urban Air/i);
    await user.type(input, 'Is it safe to jog?');
    await user.click(screen.getByRole('button', { name: /Send message/i }));

    await waitFor(() => {
      expect(screen.getByText(/in Mysuru today/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /New chat/i }));
    expect(screen.getByText(/how can I help with today/i)).toBeInTheDocument();
  });

  it('NearbyHospitalsSection handles missing Geoapify API key gracefully', () => {
    render(
      <NearbyHospitalsSection
        userLat={12.305}
        userLng={76.655}
        activeCityName="Mysuru"
      />
    );
    expect(
      screen.getByText(/Nearby Medical Care Unavailable/i)
    ).toBeInTheDocument();
  });
});
