import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CachedAiAdvisory } from '../../services/geminiAdvisoryService';
import type { MedicalFacility } from '../../types/hospital';
import { AiAdvisoryCard } from '../aqi/AiAdvisoryCard';
import { HospitalCard } from '../hospitals/HospitalCard';
import {
  buildPopupHtml,
  createMedicalPinIcon,
  createUserLocationIcon,
  spreadOverlappingCoordinates,
} from '../hospitals/hospitalMapHelpers';

function makeFacility(
  overrides: Partial<MedicalFacility> = {}
): MedicalFacility {
  return {
    id: 'hosp-1',
    name: 'Apollo BGS Hospital',
    type: 'Hospital',
    address: 'Adichunchanagiri Road, Mysuru',
    distanceMeters: 1450,
    lat: 12.295,
    lng: 76.625,
    phone: '+91-821-2568888',
    openingHours: '24/7',
    ...overrides,
  };
}

function makeCachedAdvisory(): CachedAiAdvisory {
  return {
    cacheKey: 'abc_9_us_epa',
    aqi: 45,
    aqiBucket: 9,
    aqiStandard: 'us_epa',
    profileHash: 'abc',
    city: 'Mysuru',
    generatedAt: new Date().toISOString(),
    advisory: {
      headline: 'Riya, air quality is Good (45) — safe for all.',
      recommendations: [
        'Safe for your daily commute.',
        'No mask needed outdoors.',
        'Keep windows open for ventilation.',
      ],
      bestTimeNote: '8 AM – 10 AM (avg ~35 AQI)',
    },
  };
}

describe('HospitalCard, hospitalMapHelpers, and AiAdvisoryCard', () => {
  it('HospitalCard renders details, directions, phone, and supports click/keyboard selection', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const facility = makeFacility();

    render(
      <HospitalCard
        facility={facility}
        activeCityName="Mysuru"
        isSelected={false}
        onSelect={onSelect}
      />
    );

    expect(screen.getByText('Apollo BGS Hospital')).toBeInTheDocument();
    expect(screen.getByText(/1\.\d km/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Directions/i })).toHaveAttribute(
      'href',
      expect.stringContaining('google.com/maps/dir')
    );

    await user.click(screen.getByText('Apollo BGS Hospital'));
    expect(onSelect).toHaveBeenCalledWith(facility);

    const card = screen.getByRole('button', { name: /Apollo BGS Hospital/i });
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('hospitalMapHelpers builds safe escaped popups, icons, and spreads overlapping pins', () => {
    const userIcon = createUserLocationIcon();
    const pinDefault = createMedicalPinIcon(false);
    const pinSelected = createMedicalPinIcon(true);
    expect(userIcon.options.iconSize).toEqual([28, 28]);
    expect(pinDefault.options.iconSize).toEqual([32, 40]);
    expect(pinSelected.options.html).toContain('scale(1.2)');

    const html = buildPopupHtml(
      makeFacility({ name: '<script>alert(1)</script> Clinic' }),
      'Mysuru'
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');

    const overlapping = [
      makeFacility({ id: 'a', lat: 12.3, lng: 76.65 }),
      makeFacility({ id: 'b', lat: 12.3, lng: 76.65 }),
      makeFacility({ id: 'c', lat: 12.4, lng: 76.7 }),
    ];
    const spread = spreadOverlappingCoordinates(overlapping);
    expect(spread.get('c')).toEqual([12.4, 76.7]);
    expect(spread.get('a')).not.toEqual(spread.get('b'));
  });

  it('AiAdvisoryCard renders loading, error, and cached advisory with regenerate trigger', async () => {
    const user = userEvent.setup();
    const onRegenerate = vi.fn();

    const { rerender } = render(
      <AiAdvisoryCard
        cached={null}
        isLoading={true}
        error={null}
        firstName="Riya"
        onRegenerate={onRegenerate}
      />
    );
    expect(
      screen.getByText(/Snapping together your personalized advice/i)
    ).toBeInTheDocument();

    rerender(
      <AiAdvisoryCard
        cached={null}
        isLoading={false}
        error="AI service busy"
        firstName="Riya"
        onRegenerate={onRegenerate}
      />
    );
    expect(screen.getByText(/AI service busy/i)).toBeInTheDocument();

    rerender(
      <AiAdvisoryCard
        cached={makeCachedAdvisory()}
        isLoading={false}
        error={null}
        firstName="Riya"
        onRegenerate={onRegenerate}
      />
    );
    expect(
      screen.getByText(/Riya, air quality is Good \(45\)/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/No mask needed outdoors\./i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Refresh/i }));
    expect(onRegenerate).toHaveBeenCalledTimes(1);
  });
});
