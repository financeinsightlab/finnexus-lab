import {describe,it,expect} from 'vitest';
import {renderCourse} from '../scripts/powerbi-html.mjs';
describe('standalone course heading semantics',()=>{
 it('retains all current lesson headings as sections and preserves radio IDs, visible styles and one accessible document title',()=>{const html=renderCourse();if(!html)throw Error('Course export unavailable');expect((html.match(/<h1\b/gi)||[]).length).toBe(1);expect((html.match(/<h2\b[^>]*class=["'][^"']*course-lesson-heading/gi)||[]).length).toBeGreaterThanOrEqual(390);expect(html).toContain('#r-h1:checked');expect(html).toContain('.hero .course-lesson-heading');expect(html).toContain('Kunwar Analytics Skill Academy');});
});