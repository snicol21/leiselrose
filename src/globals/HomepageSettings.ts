import type { GlobalConfig } from 'payload'
import { isStaff } from '../lib/access'
import {
  DEFAULT_SPOTLIGHT_TAG,
  DEFAULT_SPOTLIGHT_TITLE,
} from '../lib/homepage-spotlight'

export const HomepageSettings: GlobalConfig = {
  slug: 'homepage-settings',
  label: 'Homepage Settings',
  access: {
    read: () => true,
    update: ({ req }) => isStaff(req.user),
  },
  fields: [
    {
      name: 'spotlightEnabled',
      type: 'checkbox',
      defaultValue: true,
      label: 'Show spotlight on homepage',
    },
    {
      name: 'spotlightTitle',
      type: 'text',
      required: false,
      defaultValue: DEFAULT_SPOTLIGHT_TITLE,
      label: 'Spotlight title',
    },
    {
      name: 'spotlightTag',
      type: 'text',
      required: false,
      defaultValue: DEFAULT_SPOTLIGHT_TAG,
      label: 'Spotlight tag',
      admin: {
        description: 'Preset Studio tag or any custom color or vibe tag.',
      },
    },
  ],
}
