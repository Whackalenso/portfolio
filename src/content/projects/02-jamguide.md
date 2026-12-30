---
title: jamguide
cover: 
    src: icon.png
    scale: .85
gallery:
  - full: 
      src: macbook1.png
      scale: .98
      fill: "#FDFBC4"
    height: 1.4
  - split: 
    - src: jam.png
      scale: 0.95
      fill: "#020618"
    - src: combined-mobile.png
      scale: 0.9
      fill: "#F2871E"

links:
  - external: jamguide.org
  - instagram: https://www.instagram.com/jamguide/
---

JamGuide is an online platform for musicians to find local jam sessions, with the greater goal of fostering more connection among musicians. There are currently 115 jams on the website primarily located in the Bay Area, with genres of primarily jazz and bluegrass.

### My Role

![Wireframing sesh with founder Spencer Krenz](spencer.jpeg)

I worked on this as part of a small team. My role covered most areas of the engineering and design side:

* **Full stack development.** I was the primary developer of the web frontend, mobile frontend, and backend. I researched technologies to use for our stack and utilized NextJS, React Native, FastAPI, PostgreSQL, Clerk, Supabase, Git, Vercel, Railway, Google APIs, and other small libraries handling our database system and authentication.
* **Product management.** I was involved in the discussion of what significant features would help steer the platform toward or away from its greater mission.
* **UI/UX Design.** Helped wireframe the early stages of the platform. Helped design the layout of features such as jam cards, the musician's directory, the onboarding process, and filtering, such that the platform is intuitive to use. Used Posthog analytics and listened to user feedback to iterate on our designs. Designed components to look aesthetically pleasing and familiar.

# Features

## Explore Page

A map view lets you explore jam sessions geographically. Each pin represents a jam session that occurs regularly, color-coded by genre. Click on a pin to bring up jam details. The map is complemented by a list view of all the jams visible on your selected portion of the map. Filters at the top of the screen let the user find the specific jam they might be looking for by filtering results by genre, day, skill level, etc.

## Submitting, Claiming, and Editing Jams

Anyone can publish a jam to JamGuide (provided they have an account), providing details such as venue, time, skill level, and photos. If the host of a jam sees that their jam has been submitted by someone else, they can request a claim to take ownership. While logged in you can edit or delete any jams you control.

## Accounts


Anyone can make an account for free. This allows you to view other musicians on the platform in the musician directory, submit jams, and request claims over other jams. You can add additional information in your profile related to if you're a musician, what genres you're into, etc.

![Mobile demo](output.webm)

# What Next?

Recently, we practically completed a beta version of JamGuide for mobile, which would include major features such as favoriting, messaging, notifications, and a blog section, leading the platform into a more interactive, social-media-like direction. However, questions were still left unanswered as to whether these features would actually be valued, or more specifically, whether they provide anything that other platforms such as Instagram or Partiful don't already. For now, JamGuide remains a "bulletin board" for events rather than a fully fleshed out platform.