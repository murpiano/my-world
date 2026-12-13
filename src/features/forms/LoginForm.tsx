import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Archive } from '@/data/archive';
import type { PickedPlace } from '@/data/places';
import { logIn } from '@/state/user';
import { localProfileProblem } from './fields';
import { PlaceField } from './PlaceField';
import { Acts, Btn, Field, Note, Sheet } from './Sheet';

/** Logging in swaps the demo for the owner's archive, so the page opens again with it. */
export function LoginForm({
  archive,
  why,
  onClose,
}: {
  archive: Archive;
  why: string | null;
  onClose: () => void;
}) {
  const { t: tr } = useTranslation();
  const [name, setName] = useState('');
  const [error, setError] = useState(false);
  const [home, setHome] = useState<PickedPlace | null>(null);
  const problem = localProfileProblem(name, home, tr);

  const submit = () => {
    if (problem || !home) return;
    const { name: city, country, countryId, lat, lon } = home;
    try {
      logIn({
        name: name.trim(),
        email: '',
        home: { name: city, country, countryId, lat, lon },
      });
    } catch {
      setError(true);
      return;
    }
    location.reload();
  };

  return (
    <Sheet
      title={tr('forms.localProfileTitle')}
      lead={`${why ? `${tr(why)} ` : ''}${tr('forms.localProfileLead')}`}
      onClose={onClose}
    >
      <Field label={tr('forms.name')} htmlFor="fName">
        <input
          id="fName"
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <PlaceField
        id="fHome"
        label={tr('forms.homeBase')}
        archive={archive}
        value={home}
        onPick={setHome}
      />
      <Acts>
        <Btn onClick={onClose}>{tr('forms.cancel')}</Btn>
        <Btn variant="main" disabled={problem !== null} onClick={submit}>
          {tr('forms.localProfileTitle')}
        </Btn>
      </Acts>
      {problem && name && <Note problem>{problem}</Note>}
      {error && <Note problem>{tr('forms.profileSaveFailed')}</Note>}
      <Note>{tr('forms.localStorageNote')}</Note>
    </Sheet>
  );
}
