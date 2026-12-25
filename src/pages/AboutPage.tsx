import React from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { SafeImage } from '../components/SafeImage';

export function AboutPage() {
  const { settings } = useStore();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 animate-soft-enter">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center pb-16 border-b border-[#E6DDD1]">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs font-medium tracking-wider text-[#A65D43]">About {settings.studioName}</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#292521] leading-tight">
            Crafted with patience, shaped for quiet living.
          </h1>
          <p className="text-base text-[#5E544B] leading-relaxed">{settings.aboutStory}</p>
          <div className="pt-2">
            <Link
              to="/products"
              className="inline-flex items-center px-5 py-2.5 rounded-md bg-[#292521] text-white text-sm font-medium hover:bg-[#A65D43] transition-colors"
            >
              Explore Our Work
            </Link>
          </div>
        </div>
        <div className="lg:col-span-6">
          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#EDE5D9]">
            <SafeImage
              src={settings.heroImage}
              alt="Inside Creative Craft Studio"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-10 py-16">
        <div className="space-y-3">
          <p className="text-xs font-medium tracking-wider text-[#82776D]">01. Our Mission</p>
          <h2 className="font-display text-2xl font-semibold text-[#292521]">Direct from the Maker</h2>
          <p className="text-sm text-[#665C52] leading-relaxed">{settings.aboutMission}</p>
        </div>
        <div className="space-y-3">
          <p className="text-xs font-medium tracking-wider text-[#82776D]">02. Our Vision</p>
          <h2 className="font-display text-2xl font-semibold text-[#292521]">Lasting Everyday Objects</h2>
          <p className="text-sm text-[#665C52] leading-relaxed">{settings.aboutVision}</p>
        </div>
        <div className="space-y-3">
          <p className="text-xs font-medium tracking-wider text-[#82776D]">03. Craftsmanship</p>
          <h2 className="font-display text-2xl font-semibold text-[#292521]">Honest Natural Materials</h2>
          <p className="text-sm text-[#665C52] leading-relaxed">{settings.aboutCraftsmanship}</p>
        </div>
      </div>
    </div>
  );
}
