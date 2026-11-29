export const postStatus = post => post.status || 'published';

export function countPostStatuses(posts) {
  return posts.reduce((counts, post) => {
    counts.all += 1;
    const status = postStatus(post);
    if (status === 'draft' || status === 'published') counts[status] += 1;
    return counts;
  }, { all: 0, published: 0, draft: 0 });
}

export function filterPosts(posts, { status = 'all', type = 'all', query = '' } = {}) {
  const search = query.trim().toLocaleLowerCase();
  return posts.filter(post => (status === 'all' || postStatus(post) === status)
    && (type === 'all' || post.type === type)
    && (!search || (post.caption || '').toLocaleLowerCase().includes(search)));
}

export function detectPostType(files) {
  if (!files.length) return 'text';
  if (files.length > 1) return 'carousel';
  return files[0].type.startsWith('video/') ? 'reel' : 'photo';
}

export function validatePostFiles(files) {
  for (const file of files) {
    const video = file.type.startsWith('video/');
    if (!video && !file.type.startsWith('image/')) return 'Choose an image or video file.';
    const limit = video ? 200 : 20;
    if (file.size > limit * 1024 * 1024) return file.name + ' exceeds the ' + limit + ' MB limit.';
  }
  return '';
}

export function validatePost({ caption, files }) {
  if (!caption.trim() && !files.length) return 'Add a photo, video or caption to continue.';
  if (caption.length > 2200) return 'Keep the caption to 2,200 characters or fewer.';
  return '';
}

// Upload all media before inserting the record. The caller owns UI state and retries.
export async function savePostSubmission({ creatorId, files, caption, tags = [], location = '', asDraft = false, coverFile = null }, { upload, create }, onProgress = () => {}) {
  if (!creatorId) throw new Error('Sign in before saving a post.');
  const error = validatePost({caption, files}) || validatePostFiles(files);
  if (error) throw new Error(error);
  const urls = [];
  const total = files.length + (coverFile ? 1 : 0) + 1;
  for (const file of files) {
    urls.push(await upload(creatorId, file));
    onProgress(Math.round(urls.length / total * 100));
  }
  let thumbnailUrl = files[0]?.type.startsWith('image/') ? urls[0] : null;
  if (coverFile) {
    thumbnailUrl = await upload(creatorId, coverFile);
    onProgress(Math.round((files.length + 1) / total * 100));
  }
  const result = await create({creatorId, type: detectPostType(files), mediaUrl: urls[0] || null,
    mediaUrls: urls, thumbnailUrl, caption: caption.trim(), tags, location: location.trim(),
    status: asDraft ? 'draft' : 'published'});
  onProgress(100);
  return result;
}

export function mediaFromPost(post) {
  const urls = post.media_urls?.length ? post.media_urls : post.media_url ? [post.media_url] : [];
  return urls.map(url => ({url, type: /\.(mp4|mov|webm|m4v|ogg|ogv|avi|mpeg|mpg|3gp|3g2|mkv|wmv|ts|mts|m2ts)(?:[?#]|$)/i.test(url) || (urls.length === 1 && ['video','reel'].includes(post.type)) ? 'video' : 'image'}));
}

