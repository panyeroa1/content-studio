
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React from 'react';
import './WelcomeScreen.css';
import { useTools, Template } from '../../../lib/state';

const welcomeContent: Record<Template, { title: string; description: string; prompts: string[] }> = {
  'site-review': {
    title: 'Site Review (YouTube Style)',
    description: 'High-energy tech review focused on AI innovation.',
    prompts: [
      "Let's check out this new UI.",
      "What do you think of this feature?",
      'Innovation score for this?',
    ],
  },
  'ai-tutorial': {
    title: 'AI Tutorial',
    description: 'Explain complex concepts simply with real-time feedback.',
    prompts: [
      'How does this work?',
      'Can you explain the logic here?',
      'Give me a pro-tip for this step.',
    ],
  },
  'innovation-news': {
    title: 'Innovation News',
    description: 'Professional news anchor coverage of tech breakthroughs.',
    prompts: [
      'Breaking news on this site.',
      'Reporting live from the portal.',
      'What are the headline features?',
    ],
  },
};

const WelcomeScreen: React.FC = () => {
  const { template, setTemplate } = useTools();
  const { title, description, prompts } = welcomeContent[template];
  return (
    <div className="welcome-screen">
      <div className="welcome-content">
        <div className="title-container">
          <span className="welcome-icon">mic</span>
          <div className="title-selector">
            <select value={template} onChange={(e) => setTemplate(e.target.value as Template)} aria-label="Select a template">
              <option value="site-review">Site Review</option>
              <option value="ai-tutorial">AI Tutorial</option>
              <option value="innovation-news">Innovation News</option>
            </select>
            <span className="icon">arrow_drop_down</span>
          </div>
        </div>
        <p>{description}</p>
        <div className="example-prompts">
          {prompts.map((prompt, index) => (
            <div key={index} className="prompt">{prompt}</div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default WelcomeScreen;
