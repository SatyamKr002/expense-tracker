import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import InfiniteScroll from './InfiniteScroll';

const lastObserver = () => IntersectionObserver.instances.at(-1);

describe('InfiniteScroll', () => {
  it('renders nothing when every item is shown', () => {
    const { container } = render(<InfiniteScroll shown={20} total={20} onLoadMore={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('loads the next page when the end comes into view', async () => {
    const onLoadMore = vi.fn().mockResolvedValue();
    render(<InfiniteScroll shown={20} total={45} onLoadMore={onLoadMore} />);

    expect(screen.getByText('Loading more…')).toBeInTheDocument();
    await act(async () => lastObserver().trigger(true));

    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('does not load while the end is out of view', async () => {
    const onLoadMore = vi.fn().mockResolvedValue();
    render(<InfiniteScroll shown={20} total={45} onLoadMore={onLoadMore} />);

    await act(async () => lastObserver().trigger(false));

    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it('starts loading a little before the end is visible', () => {
    render(<InfiniteScroll shown={20} total={45} onLoadMore={vi.fn()} />);
    expect(lastObserver().options.rootMargin).toBe('0px 0px 240px 0px');
  });

  it('shows Retry after a failed load instead of trying again by itself', async () => {
    const user = userEvent.setup();
    const onLoadMore = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce();
    render(<InfiniteScroll shown={20} total={45} onLoadMore={onLoadMore} />);

    await act(async () => lastObserver().trigger(true));

    expect(screen.getByText("Couldn't load more.")).toBeInTheDocument();
    expect(IntersectionObserver.instances).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(onLoadMore).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Loading more…')).toBeInTheDocument();
  });

  it('watches again after a page arrives', async () => {
    const onLoadMore = vi.fn().mockResolvedValue();
    const { rerender } = render(<InfiniteScroll shown={20} total={45} onLoadMore={onLoadMore} />);

    await act(async () => lastObserver().trigger(true));
    rerender(<InfiniteScroll shown={40} total={45} onLoadMore={onLoadMore} />);
    await act(async () => lastObserver().trigger(true));

    expect(onLoadMore).toHaveBeenCalledTimes(2);
  });
});
