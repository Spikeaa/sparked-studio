import React from "react";
import { Composition, Folder, Still } from "remotion";
import { AdviceList, ClientSeeking, Carousel, EventFlyer, Testimonial, QuoteCream, QuotePhoto, StatCard } from "./stills";
import { CalmStatReel, QuoteReel, calmStatFrames, quoteReelFrames } from "./reels";
import { paceFactor } from "./brand";
import { StoryReel, storyFrames } from "./story";
import { AppIcon } from "./icon";

// Composition ids must match library/templates.json. Default props are examples for the Remotion preview only.
export const RemotionRoot: React.FC = () => (
  <>
    <Folder name="Images">
      <Still
        id="quote-photo"
        component={QuotePhoto}
        width={1080}
        height={1350}
        defaultProps={{ kicker: "A reminder", lead: "The right person won’t make you question", accent: "your worth.", photo: "candles-dusk.jpg" }}
      />
      <Still
        id="quote-cream"
        component={QuoteCream}
        width={1080}
        height={1350}
        defaultProps={{
          kicker: "A note on self-love",
          lead: "Being single isn’t a waiting room.",
          accent: "It’s a room of your own.",
          body: "Fill it with friends, good books and plans you’d make anyway. The right person should add to that life, not rescue you from it.",
        }}
      />
      <Still
        id="advice-list"
        component={AdviceList}
        width={1080}
        height={1350}
        defaultProps={{
          kicker: "First-date advice",
          titleLead: "3 quiet",
          titleAccent: "green flags",
          titleTail: "on a first date",
          items: [
            { title: "They ask a follow-up question", body: "Not just “what do you do?” but “what do you love about it?”" },
            { title: "They’re kind to the waiter", body: "How they treat strangers is how they’ll treat you on a bad day." },
            { title: "They make the next plan", body: "Clear interest beats playing it cool, every time." },
          ],
        }}
      />
      <Still
        id="stat-card"
        component={StatCard}
        width={1080}
        height={1350}
        defaultProps={{
          kicker: "Love, in numbers",
          statLead: "The median age a woman marries in England & Wales is",
          value: "33.0",
          unit: "years",
          why: "In my work, I rarely meet women who are in a rush. They’re waiting for someone who feels safe, steady and certain, and that kind of person is worth the wait.",
          takeaway: "Later isn’t lesser. It’s choosier.",
          source: "ONS, Marriages in England and Wales: 2023",
        }}
      />
      <Still
        id="client-seeking"
        component={ClientSeeking}
        width={1080}
        height={1350}
        defaultProps={{
          headline: "Looking for a kind, curious man",
          accent: "for a wonderful client.",
          about: ["Early 40s, lives in North London", "Architect, loves galleries and long walks", "Warm, witty, family-minded"],
          lookingFor: ["40–50, based in London", "Emotionally available", "Ready for something real"],
          cta: "Know someone? Message me",
        }}
      />
      <Still
        id="event-flyer"
        component={EventFlyer}
        width={1080}
        height={1350}
        defaultProps={{
          kicker: "You're invited",
          title: "Singles Supper Club",
          accent: "an evening of good company",
          date: "Friday 12 December",
          time: "7pm",
          place: "The Ivy Chelsea Garden, London",
          price: "£45 · dinner and a glass of fizz",
          cta: "Book: sparkedconnection.co.uk",
          photo: "candles-dusk.jpg",
        }}
      />
      <Still
        id="testimonial-card"
        component={Testimonial}
        width={1080}
        height={1350}
        defaultProps={{ kicker: "Kind words", quote: "Anna listened in a way no app ever could. Six months on, I can't imagine life without him.", who: "S., 41, Islington", note: "Member since 2025" }}
      />
      <Still
        id="carousel"
        component={Carousel}
        width={1080}
        height={1350}
        defaultProps={{
          kicker: "Before your first date",
          title: "5 quiet signs",
          accent: "it could be love",
          items: [
            { title: "You stop performing", body: "You laugh at your own joke and don't check if they did." },
            { title: "Time disappears", body: "You look up and the café is stacking chairs." },
            { title: "They ask a second question", body: "Curiosity is the most underrated kind of chemistry." },
          ],
          cta: "Save this for your next date",
          photo: "candles-dusk.jpg",
          page: 0,
        }}
      />
      <Still id="app-icon" component={AppIcon} width={256} height={256} />
    </Folder>
    <Folder name="Reels">
      <Composition
        id="story-reel"
        component={StoryReel}
        durationInFrames={storyFrames([], 1)}
        calculateMetadata={({ props }) => ({ durationInFrames: storyFrames(props.scenes, paceFactor(props.pace), props.design, props.music) })}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          tone: "rose",
          pace: "calm",
          sparkles: true,
          source: "ONS, Divorces in England and Wales: 2024 and 2025",
          music: "1081.mp3",
          scenes: [
            { type: "title", kicker: "Something to think about", text: "Are marriages", accent: "lasting longer?", mark: "underline", clip: "4664.mp4" },
            { type: "line", title: "How long a marriage lasts before divorce", points: [{ label: "1985", value: "8.9" }, { label: "2025", value: "13.0" }], unit: "years" },
            { type: "polaroid", photo: "couple-laughing-golden.jpg", caption: "chosen, not rushed", text: "The people I meet are taking their time." },
            { type: "card", kicker: "From my work", text: "Love doesn’t need a deadline.", accent: "It needs the right person.", mark: "highlight" },
            { type: "quote", text: "Take your time.", accent: "Choose well.", mark: "circle", clip: "39963.mp4" },
            { type: "outro" },
          ],
        }}
      />
      <Composition
        id="calm-stat-reel"
        component={CalmStatReel}
        durationInFrames={calmStatFrames(1)}
        calculateMetadata={({ props }) => ({ durationInFrames: calmStatFrames(paceFactor(props.pace)) })}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          hook: "Why are we marrying later than ever?",
          statLead: "The median age a woman marries in England & Wales is now",
          value: "33.0",
          unit: "years",
          why: "In my work, it’s rarely about time. It’s about waiting for someone who feels safe enough to build a life with.",
          takeaway: "Later isn’t lesser. It’s choosier.",
          source: "ONS, Marriages in England and Wales: 2023",
          photos: ["holding-hands.jpg", "couple-walking-sunset.jpg", "coffee-hands.jpg", "candles-dusk.jpg"],
          look: "photo",
          tone: "rose",
          pace: "calm",
          sparkles: true,
        }}
      />
      <Composition
        id="quote-reel"
        component={QuoteReel}
        durationInFrames={quoteReelFrames(1)}
        calculateMetadata={({ props }) => ({ durationInFrames: quoteReelFrames(paceFactor(props.pace)) })}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          kicker: "A reminder",
          lead: "The right person won’t make you question",
          accent: "your worth.",
          photos: ["candles-dusk.jpg", "rooftop-sunset-couple.jpg"],
          tone: "rose",
          pace: "calm",
          sparkles: true,
        }}
      />
    </Folder>
  </>
);
