import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ABOUT_HERO_PHOTO, ABOUT_HERO_SRCSET, ABOUT_PHOTOS } from '../../core/photos';
import { TranslatePipe, marker } from '../../core/i18n/i18n';

@Component({
  selector: 'app-about',
  imports: [TranslatePipe, RouterLink],
  templateUrl: './about.html',
  styleUrl: './about.scss',
})
export class About {
  protected readonly heroPhoto = ABOUT_HERO_PHOTO;
  protected readonly heroSrcset = ABOUT_HERO_SRCSET;
  protected readonly photos = ABOUT_PHOTOS;

  protected readonly faq = [
    {
      q: marker('How do I pay for a hike?'),
      a: marker(
        'For now you pay the guide on the day, in cash. Booking on Jbalna reserves your spot; online payment will come later.',
      ),
    },
    {
      q: marker('Can I cancel a booking?'),
      a: marker(
        'Yes, from My bookings, at any time before the day of the hike. Your spots go back to other hikers.',
      ),
    },
    {
      q: marker('What does "Verified guide" mean?'),
      a: marker(
        'Our team has checked the guide’s experience and certifications (mountain leader, first aid). Guides waiting for this check show "Verification pending".',
      ),
    },
    {
      q: marker('How are the levels defined?'),
      a: marker(
        'Easy: under 4 hours and little climbing, fine for families. Medium: a full day with steady climbs. Hard: long days, steep or rocky ground, good fitness needed.',
      ),
    },
    {
      q: marker('I am a guide. How do I publish my hikes?'),
      a: marker(
        'Create a guide account, add your routes (trail, distance, level) from your dashboard, then publish dates with a price and a number of spots.',
      ),
    },
  ];
}
