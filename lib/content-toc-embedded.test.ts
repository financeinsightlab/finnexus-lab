import {describe,it,expect} from 'vitest';
import {embeddedContentHeadings,extractHeadings} from './content-toc';
import {markdownToBlocks} from './blocks/registry';
import {renderBlocks} from './blocks/renderer';
describe('embedded public article headings',()=>{
 it('demotes only document-level headings without changing source or anchor',()=>{const blocks=markdownToBlocks('# Source title\n\n## Section\n\nOriginal content.'),before=JSON.stringify(blocks),converted=embeddedContentHeadings(blocks);expect(JSON.stringify(blocks)).toBe(before);expect(renderBlocks(converted)).not.toContain('<h1');expect(renderBlocks(converted)).toContain('Original content.');expect(extractHeadings(converted,3)).toEqual([{id:'source-title',text:'Source title',level:2},{id:'section',text:'Section',level:2}]);});
});