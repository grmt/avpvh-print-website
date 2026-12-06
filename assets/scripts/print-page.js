// begin loading posts

// and append them to the page
function PmbPrintPage(avpvh_prwb_instance_vars, translations) {
    this.header_selector = avpvh_prwb_instance_vars.header_selector;
    this.header = null;
    this.status_span_selector = avpvh_prwb_instance_vars.status_span_selector;
    this.status_span = null;
    this.posts_count_span_selector = avpvh_prwb_instance_vars.posts_count_span_selector;
    this.posts_count_span = null;
    this.posts_div_selector = avpvh_prwb_instance_vars.posts_div_selector;
    this.posts_div = null;
    this.waiting_area_selector = avpvh_prwb_instance_vars.waiting_area_selector;
    this.waiting_area = null;
    this.print_ready_selector = avpvh_prwb_instance_vars.print_ready_selector;
    this.print_ready = null;
    this.loading_content_selector = avpvh_prwb_instance_vars.loading_content_selector;
    this.loading_content = null;
    this.proxy_for = avpvh_prwb_instance_vars.proxy_for;
    this.locale = avpvh_prwb_instance_vars.locale;
    this.image_size = avpvh_prwb_instance_vars.image_size;
    this.translations = translations;
    this.columns = avpvh_prwb_instance_vars.columns;
    this.post_type = avpvh_prwb_instance_vars.post_type;
    this.total_posts = 0;
    this.posts = [];
    this.taxonomies = {};
    this.ordered_posts = [];
    this.comments = [];
    this.total_comments = 0;
    this.ordered_comments = [];
    this.rendering_wait = avpvh_prwb_instance_vars.rendering_wait;
    // Never run another site's scripts: inline JS is only kept for content from this site.
    this.include_inline_js = avpvh_prwb_instance_vars.include_inline_js && ! avpvh_prwb_instance_vars.proxy_for;
    this.excludeExternalContent = avpvh_prwb_instance_vars.exclude_external_content;
    this.links = avpvh_prwb_instance_vars.links;
    this.showUrl = avpvh_prwb_instance_vars.show_url;
    this.showId = avpvh_prwb_instance_vars.show_id;
    this.showAuthor = avpvh_prwb_instance_vars.show_author;
    this.showTitle = avpvh_prwb_instance_vars.show_title;
    this.showFeaturedImage = avpvh_prwb_instance_vars.show_featured_image;
    this.showDate = avpvh_prwb_instance_vars.show_date;
    this.showCategories = avpvh_prwb_instance_vars.show_categories;
	this.showExcerpt = avpvh_prwb_instance_vars.show_excerpt;
    this.showContent = avpvh_prwb_instance_vars.show_content;
	this.showComments = avpvh_prwb_instance_vars.show_comments;
	this.showDivider = avpvh_prwb_instance_vars.show_divider;
	this.filters = avpvh_prwb_instance_vars.filters;
	this.foogallery = avpvh_prwb_instance_vars.foogallery;
	this.isUserLoggedIn = avpvh_prwb_instance_vars.is_user_logged_in;
	this.format = avpvh_prwb_instance_vars.format;
	this.statuses = avpvh_prwb_instance_vars.statuses;
	this.author = avpvh_prwb_instance_vars.author;
	this.post = avpvh_prwb_instance_vars.post;
	this.order = avpvh_prwb_instance_vars.order;
	this.working = false;
	this.shortcodes = avpvh_prwb_instance_vars.shortcodes;
	this.can_view_sensitive_data = null;
	this.lang = avpvh_prwb_instance_vars.lang;
    /**
     * Initializes variables and begins fetching taxonomies, then gets started fetching posts/pages.
     * @function
     */
    this.initialize = function () {
        this.header = jQuery(this.header_selector);
        this.status_span = jQuery(this.status_span_selector);
        this.posts_count_span = jQuery(this.posts_count_span_selector);
        this.posts_div = jQuery(this.posts_div_selector);
        this.waiting_area = jQuery(this.waiting_area_selector);
        this.print_ready = jQuery(this.print_ready_selector);
        this.loading_content = jQuery(this.loading_content_selector);

        this.preloadTaxonomies();
    };
    this.preloadTaxonomies = function() {
			var alltaxonomiesCollection = new wp.api.collections.Taxonomies();
			alltaxonomiesCollection.fetch(
				{
					data: this.getCollectionQueryData(),
				}
			).then(
				(taxonomies) => {
					this.working = true;
					this.taxonomies = taxonomies;
					// ok we have everything we need to start. So let's get it started!
					this.beginLoading();
				},
				(jqxhr,textStatus,errorThrown) => {
				    // Somehow different browsers + server configurations return different error responses, even when it's the same unauthorized error
                    // This accounts for when it's "Forbidden", "Unauthorized" or "" (blank, but there's a response code in the JSON)
					var isAuthError = errorThrown === 'Forbidden'
						|| errorThrown === 'Unauthorized'
						|| jqxhr.status === 401
						|| jqxhr.status === 403
						|| (jqxhr.responseJSON instanceof Object && (jqxhr.responseJSON.code === 'rest_cannot_view' || jqxhr.responseJSON.code === 'rest_forbidden'));
					if(this.can_view_sensitive_data && isAuthError){
						// They might be logged-in but not have permission to
						// edit the post. So try again once in read context.
						this.can_view_sensitive_data = false;
						this.preloadTaxonomies();
					} else {
						var errorMessage = (jqxhr.responseJSON instanceof Object && jqxhr.responseJSON.message)
							? jqxhr.responseJSON.message
							: (errorThrown || textStatus || String(jqxhr.status || ''));
						this.stopAndShowError(errorMessage);
					}

				});
    }

    this.getCollection = function() {
        if(this.post_type === 'post') {
            return new wp.api.collections.Posts();
        } else if(this.post_type === 'page') {
            return new wp.api.collections.Pages();
        } else {
            throw 'Invalid post type.';
        }
    };

    this.getPostsCollectionQueryData = function () {
        var data = this.getCollectionQueryData();
        if(this.canGetSensitiveData()){
					data.status = this.statuses || 'publish';
					if(data.status.includes('password')){
						data.status = data.status.filter(function(value){return value!=='password';});
						if(! data.status.includes('publish')){
							data.status.push('publish');
						}
					}
        }
        data._embed = 1;
        if(this.post_type === 'post') {
            data.orderby = 'date';
            data.order = 'asc';
        }
		if(this.filters){
			jQuery.extend(data, this.filters);
		}
		if(this.author){
		    data.author=this.author;
        }
        if(this.post){
            data.include=this.post;
        }
        return data;
    };

	this.getCommentsCollectionQueryData = function () {
		var data = this.getCollectionQueryData();
		data.order = 'asc';
		return data;
	};

	this.getCollectionQueryData = function () {
		let data = {};
        if( this.proxy_for){
			data.proxy_for = this.proxy_for;
        }
        // If they're logged in, and its a request for this site, try to show password-protected content
        if( this.canGetSensitiveData()) {
			data.context = 'edit';
		}
        // Add the language if WPML or someone set it.
        if(this.lang){
            data.lang = this.lang;
        }
		return data;
	};

	this.canGetSensitiveData = function() {
	    if(this.can_view_sensitive_data === null){
	        this.can_view_sensitive_data = this.isUserLoggedIn && ! this.proxy_for;
      }
      return this.can_view_sensitive_data;
    };



    this.getCommentCollection = function () {
      return new wp.api.collections.Comments();
    };

    this.beginLoading = function () {
        this.header.html(this.translations.loading_content);
        let collection = this.getCollection();
        collection.fetch(
            {
                data: this.getPostsCollectionQueryData(),

        }).then(
            (posts) => {
                this.storePostsAndMaybeFetchMore(posts, collection);
            },
            (jqxhr, textStatus, errorThrown) => {
                this.stopAndShowError(errorThrown);
            });
    };

    this.storePostsAndMaybeFetchMore = function(posts, collection) {
        if(posts === null){
            this.stopAndShowError(this.translations.no_response);
            return;
        }
        if(typeof posts === 'object' && 'errors' in posts) {
            var first_error_key = Object.keys(posts.errors)[0];
            var first_error_message = posts.errors[first_error_key];
            this.stopAndShowError(first_error_message + ' (' + first_error_key + ')');
            return;
        }
        this.posts = this.posts.concat(posts);
        // for(var post_index in posts) {
        //     this.posts_div.append(posts[post_index].content.rendered);
        // }
        this.total_posts = collection.state.totalObjects;
        var posts_so_far = this.posts.length;
        this.posts_count_span.html(posts_so_far + '/' + this.total_posts);
        if (collection.hasMore()) {
            collection.more().then(
                (posts) => {
                    this.storePostsAndMaybeFetchMore(posts, collection);
                },
                (jqxhr, textStatus, errorThrown) => {
                    this.stopAndShowError(errorThrown);
                });
        } else {
            this.maybeStoreComments();
        }
    };

    /**
     * Begins loading comments if that was requested, otherwise skips right to sorting and rendering posts.
     */
    this.maybeStoreComments = function() {
        if (this.showComments) {
            this.beginLoadingComments();
            // once we are done loading comments, we'll sort and render posts etc.
        } else {
            // skip loading comments.
            this.sortPosts();
            this.render();
        }
    };




    this.beginLoadingComments = function () {
        this.header.html(this.translations.loading_comments);
        let collection = this.getCommentCollection();
        collection.fetch({data:this.getCommentsCollectionQueryData()}).then(
            (comments) => {
                this.storeCommentsAndMaybeFetchMore(comments, collection);
            },
            (jqxhr,textStatus,errorThrown) => {
                this.stopAndShowError(errorThrown);
            });
    };

    this.storeCommentsAndMaybeFetchMore = function(comments, collection) {
        if(typeof comments === 'object' && 'errors' in comments) {
            var first_error_key = Object.keys(comments.errors)[0];
            var first_error_message = comments.errors[first_error_key];
            this.stopAndShowError( first_error_message + ' (' + first_error_key + ')');
            return;
        }
        this.comments = this.comments.concat(comments);
        this.total_comments = collection.state.totalObjects;
        let comments_so_far = this.comments.length;
        this.posts_count_span.html(comments_so_far + '/' + this.total_comments);
        if (collection.hasMore()) {
            collection.more().then(
                (comments) => {
                    this.storeCommentsAndMaybeFetchMore(comments, collection);
                },
                (jqxhr,textStatus,errorThrown) => {
                    this.stopAndShowError(errorThrown);
                });
        } else {
            this.organizeComments();
        }
    };

    this.organizeComments = function(){
        this.header.html(this.translations.organizing_comments);
        for(let i=0; i<this.comments.length; i++) {
            let comment = this.comments[i];
            if(comment.parent === 0) {
                let post = this.findPostWithId(comment.post);
                if( typeof post === 'object' && post !== null) {
                    if( jQuery.type( post.comments) !== 'array') {
                        post.comments = [];
                    }
                    post.comments.push(comment);
                }
            } else {
                let parent_comment = this.getCommentWithId(comment.parent);
                if( typeof parent_comment === 'object' && parent_comment !== null ){
                    if( jQuery.type(parent_comment.children) !== 'array') {
                        parent_comment.children = [];
                    }
                    parent_comment.children.push(comment);
                }
            }
        }
        this.sortPosts();
        this.render();
    };

    /**
     *
     * @param post_id
     * @return {*}
     */
    this.findPostWithId = function(post_id) {
        for(let i=0; i<this.total_posts; i++){
            let post = this.posts[i] || this.ordered_posts[i];
            if( post.id === post_id) {
                return post;
            }
        }
        return null;
    };

    this.getCommentWithId = function(comment_id) {
        for(let i=0; i<this.total_comments; i++){
            let comment = this.comments[i];
            if( comment.id === comment_id) {
                return comment;
            }
        }
        return null;
    };

    /**
     * Sorts posts or pages in the right order and stores them on this.ordered_posts. This is done synchronously.
     */
    this.sortPosts = function(){
        var posts_to_render = this.posts;
        if(this.post_type === 'page') {
            this.status_span.html( this.translations.organizing_posts);
            if(this.order === 'alpha'){
                this.ordered_posts = this.posts.sort(
                    (a, b) => {
                        return this.comparePostTitles(a, b);
                    }
                );
            } else {
                // Sort according to menu order first, then walk the hierarchy top-down.
                this.posts = this.posts.sort(
                    (a, b) => {
                        var menu_comparison = a.menu_order - b.menu_order;
                        if( menu_comparison > 0) {
                            return 1;
                        } else if( menu_comparison < 0 ) {
                            return -1;
                        } else {
                            return this.comparePostTitles(a, b);
                        }
                    }
                );
                posts_to_render = this.getChildrenOf(0);
                this.organizePostsInPage(posts_to_render);
                this.dontForgotOrphanPages();
            }
        } else {
            this.ordered_posts = this.posts;
        }
		// If we are reversing the posts' order, this is where we'd do it
		if(this.order === 'desc'){
			this.ordered_posts.reverse();
		}
    };

    this.comparePostTitles = function(a, b) {
        return this.getPostTitle(a).localeCompare(this.getPostTitle(b));
    };



    /**
     * @var
     */
    this.organizePostsInPage = function (posts) {
        var post = posts.shift();
        while(typeof post === 'object' ) {
            // add it to the page
            this.ordered_posts.push(post);
            if (this.post_type === 'page') {
                this.organizeChildrenOf(post.id);
            }
            post = posts.shift();
        }
    };

    /**
     * If pages didn't have the parent in the collection, they could get missed. This adds them to the end.
     */
    this.dontForgotOrphanPages = function(){
        for(var i=0;i<this.posts.length;i++){
            var page_id = this.posts[i].id;
            var found = false;
            for(var j=0; j<this.ordered_posts.length; j++){
                var added_page_id = this.ordered_posts[j].id;
                if( page_id === added_page_id){
                    found = true;
                    break;
                }
            }
            if(!found){
                this.ordered_posts.push(this.posts[i]);
            }
        }
    }

    /**
     * Renders the posts on the page
     */
    this.render = function() {
        this.header.html(this.translations.rendering_posts);
        this.renderPosts(0);
    };

    this.renderPosts = function(index) {
        var post = this.ordered_posts[index];
        if(typeof post === 'object') {
            this.status_span.html( index + '/' + this.total_posts);
            this.addPostToPage(post);
            setTimeout(
                () => {
                    this.renderPosts(index + 1);
                },
                this.rendering_wait
            );
        } else {
            this.finish();
        }

    };

    this.organizeChildrenOf = function(parent_id) {
        var children = this.getChildrenOf(parent_id);
        this.organizePostsInPage(children);
    };

    this.getChildrenOf = function( parent_id ) {
        var i = 0;
        var children_posts = [];
        while(i < this.posts.length) {
            var post = this.posts[i];
            if(post.parent === parent_id) {
                children_posts.push(post);
                this.posts.splice(i,1);
                // no need to move index on, because we've removed the item that was previously at this index
                // so there is a new item at this index now.
            } else {
                // move on, this index isn't a child
                i++;
            }
        }
        return children_posts;
    };




    this.finish = function () {
        this.header.html(this.translations.wrapping_up);
        this.status_span.html('');
        setTimeout(
            () => {
                this.header.html(this.translations.ready);
                this.print_ready.css('visibility','visible');
                this.waiting_area.hide();
                this.loading_content.hide();
                this.prettyUpPrintedPage();
                this.prettyUpPageMeta();
            },
            // Guess that we'd like 25 milliseconds per post. That's too long for simple text; too short for ones
            // with images or videos. But wait at least 200 milliseconds to prevent running before images loaded.
            this.total_posts * 25 + 200
        );
    };

    /**
     * Takes the page look better on the printed page. Mostly this helps prevent page breaks in awkward places,
     * like in the middle of images and right after headers.
     */
    this.prettyUpPrintedPage = function()
    {
        if (! this.isMarkdown() && ! this.excludeExternalContent && avpvh_prwb.external_requests_enabled !== false) {
            avpvh_prwb_convert_youtube_videos_to_images();
        }

        // Don't float things if we have more than one column. There's just not enough room for that
        if(this.columns > 1){
            avpvh_prwb_dont_float();
        }

        if(this.format !== 'ebook') {
            avpvh_prwb_add_header_classes();
		}

        // Remove inline styles added on image captions. They force a width in pixels which stinks with multiple columns.
        if(this.links === 'remove'){
            avpvh_prwb_remove_hyperlinks();
        }

        avpvh_prwb_fix_wp_videos();

        // unhide the contents.
        jQuery('.pmb-posts').toggle();

        avpvh_prwb_load_avada_lazy_images();
        avpvh_prwb_reveal_dynamic_content();

        // resize after images have had a moment to load
        setTimeout(() => {
                // Resize images after unhiding because then we can know how big images actually are.
                // btw the image size here was in inches, but we want it in pixels. There are about 100 pixels per inch.
                avpvh_prwb_resize_images(this.image_size * 100);
                jQuery('.pmb-print-page-print-button').prop('disabled', false);
        },
            // wait time corresponds to the number of images; here we're guessing they will take a few milliseconds
            jQuery('img').length * this.rendering_wait / 3
        );

        if(this.foogallery) {
            jQuery('img[data-src-fg]').each(function(arg1, arg2){
                let el = jQuery(this);
                let fgSrc = el.attr('data-src-fg');
                if (typeof fgSrc === 'string') {
                    try {
                        let parsed = new URL(fgSrc, window.location.href);
                        if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && /^https?:\/\//i.test(parsed.href)) {
                            el.attr('src', parsed.href);
                        }
                    } catch (e) {
                        // Ignore malformed image URL.
                    }
                }
            });
            setTimeout(
                () =>{
                    this.posts_div.append('<script type="text/javascript" src="/wp-includes/js/masonry.min.js?ver=3.3.2"></script><script type="text/javascript" src="/wp-content/plugins/foogallery/extensions/default-templates/shared/js/foogallery.min.js"></script><link rel="stylesheet" type="text/css" href="/wp-content/plugins/foogallery/extensions/default-templates/shared/css/foogallery.min.css">');
                },
                this.rendering_wait
            );

        }
        jQuery(document).trigger('avpvh_prwb_wrap_up');
        if (this.isMarkdown()) {
            jQuery(document).trigger('avpvh_prwb_markdown_ready');
        }
    };

    /**
     * Pretty up the site's title and URL for printing, especially for single posts.
     */
    this.prettyUpPageMeta = function() {
        if(this.post){
            var post = this.ordered_posts[0];
            if( typeof(post) === 'object') {
                var current_title = jQuery('title').text();
                var new_title = this.getPostTitle(post);
                if(current_title !== ''){
                    new_title = new_title + ' – ' + current_title;
                }
                jQuery('title').text(new_title);
            }
        }
    }

    /**
     * @var  wp.api.models.Post post
     */
    this.addPostToPage = function (post) {
        // If they can't view sensitive data, exclude password-protected posts.
        if( post.content.protected && ! this.canGetSensitiveData() && post.content.rendered === ''){
            return;
        }
        // Exclude published or password-protected posts if requested.
        if( post.status === 'publish'
          && ((! this.statuses.includes('password') && post.content.protected)
            || ( ! this.statuses.includes('publish') && ! post.content.protected))){
            return;
        }
        var html_to_add = '';
        if(this.format !== 'ebook'){
            // added CSS class "entry" for Hueman theme https://wordpress.org/themes/hueman/ whch adds that CSS class on the frontend
            // and uses it for styling.
            html_to_add += '<article id="post-' + post.id + '" class="post-' + post.id + ' post type-' + this.post_type + ' status-' + post.status + ' entry hentry pmb-post-article pmb-section" data-depth="0" data-pmb-source-url="'
                + this.escapeAttribute(post.link || '') + '" data-pmb-slug="' + this.escapeAttribute(post.slug || '') + '">'
			+ '<header class="pmb-post-header entry-header">';
        }
        if(this.showTitle) {
            var post_title_html = this.maybeStripShortcodes(this.getPostTitle(post));
            if (this.shouldLinkBrowserHeadings(post)) {
                post_title_html = '<a class="pmb-heading-link pmb-post-title-link" href="'
                    + this.escapeAttribute(post.link)
                    + '">'
                    + post_title_html
                    + '</a>';
            }
            html_to_add += '<h1 class="entry-title pmb-title">'
				+ post_title_html
				+ '</h1>';
        }
        if(this.format !== 'ebook'){
            html_to_add += '</header>';
        }
        html_to_add += '<div class="entry-meta">';
        if(this.showAuthor
            && typeof post._embedded === 'object'
            && typeof post._embedded.author === 'object'
            && typeof post._embedded.author[0] === 'object') {
            html_to_add += '<span class="byline"><span class="author-name pmb-post-meta">' + this.translations.by + ' ' + this.escapeHTML(post._embedded.author[0].name) + '</span></span>';
        }
		if(this.showId) {
			html_to_add += '<span class="post-id pmb-post-meta">' +this.translations.id + post.id + '</span> ';
		}
        if(this.showUrl) {
            html_to_add += '<span class="url pmb-post-meta"><a href="'
                + this.escapeAttribute(post.link)
                + '">'
                + this.escapeHTML(post.link)
                + '</a></span> ';
        }
        if(this.showDate) {
            html_to_add += '<span class="posted-on pmb-post-meta">'
                +   this.getPublishedDate(post)
                +   '</span> ';
        }
        if(this.post_type === 'page') {
            html_to_add += '<!-- id:' + post.id + ' , parent:' + post.parent + ', order:' + post.menu_order + '-->';
        }
        if(this.showCategories) {
			html_to_add += this.addTaxonomies(post);
		}
		html_to_add += '</div>'
			+ '<div class="entry-content post-content">';
        if(this.showFeaturedImage){
            html_to_add += this.getFeaturedImageHtml(post);
        }

        if(this.showExcerpt) {
            html_to_add += '<div class="entry-excerpt">'
                + this.maybeStripShortcodes(post.excerpt.rendered)
                + '</div>';
        }
        if(this.showContent) {
            var content_html = '';
			if (this.include_inline_js) {
				content_html = post.content.rendered;
			} else {
				var parsed_nodes = jQuery.parseHTML(post.content.rendered);
				if (parsed_nodes !== null) {
					for (var i = 0; i < parsed_nodes.length; i++) {
						if (typeof parsed_nodes[i].outerHTML === 'string') {
							content_html += parsed_nodes[i].outerHTML;
						} else if (typeof parsed_nodes[i].wholeText === 'string') {
							content_html += this.escapeHTML(parsed_nodes[i].wholeText);
						}
					}
				}
			}
			content_html = this.maybeStripShortcodes(content_html);
            if (this.excludeExternalContent) {
                content_html = this.stripExternalContent(content_html);
            }
            if (this.shouldLinkBrowserHeadings(post)) {
                content_html = this.addLinksToHeadings(content_html, post.link);
            }
			html_to_add += content_html;
		}
        html_to_add += '</div>';
		if(this.format !== 'ebook'){
			html_to_add += '</article>';
		}
		if(this.showComments){
			html_to_add += this.renderCommentsOf(post);
        }
        if(this.showDivider){
		    html_to_add += '<hr class="pmb-divider">';
        }
        this.posts_div.append(html_to_add);
    };
    /**
     * jQuery parse un-escapes HTML entities for the text nodes, so we need to re-escape them before rendering.
     * This can do that for anything.
     * @param str
     * @returns {string}
     */
    this.escapeHTML = function(str){
        var p = document.createElement("p");
        p.appendChild(document.createTextNode(str));
        var escaped_html = p.innerHTML
        p.remove();
        return escaped_html;
    }

    /**
     * Escapes a string for safe use in an HTML attribute.
     * @param str
     * @returns {string}
     */
    this.escapeAttribute = function(str){
        return this.escapeHTML(str).replace(/"/g, '&quot;');
    };

    this.normalizeUrl = function(url){
        if(typeof url !== 'string' || url === ''){
            return null;
        }
        try {
            return new URL(url, avpvh_prwb.site_url);
        } catch (error) {
            return null;
        }
    };

    this.isExternalUrl = function(url){
        var normalized_url = this.normalizeUrl(url);
        var normalized_site_url = this.normalizeUrl(avpvh_prwb.site_url);
        if(normalized_url === null || normalized_site_url === null){
            return false;
        }
        if(! ['http:', 'https:'].includes(normalized_url.protocol)){
            return false;
        }
        return normalized_url.host !== normalized_site_url.host;
    };

    this.stripExternalContent = function(content_html){
        var wrapper = document.createElement('div');
        wrapper.innerHTML = content_html;
        var src_attributes = ['src', 'data-src', 'poster'];
        var external_resource_nodes = wrapper.querySelectorAll('img, iframe, video, audio, source, embed, script');
        for (var i = 0; i < external_resource_nodes.length; i++) {
            var node = external_resource_nodes[i];
            var remove_node = false;
            for (var j = 0; j < src_attributes.length; j++) {
                var attribute = src_attributes[j];
                if (node.hasAttribute(attribute) && this.isExternalUrl(node.getAttribute(attribute))) {
                    remove_node = true;
                    break;
                }
            }
            if (! remove_node && node.hasAttribute('srcset')) {
                var srcset = node.getAttribute('srcset').split(',');
                for (var k = 0; k < srcset.length; k++) {
                    var src_candidate = srcset[k].trim().split(' ')[0];
                    if (this.isExternalUrl(src_candidate)) {
                        remove_node = true;
                        break;
                    }
                }
            }
            if (remove_node) {
                node.remove();
            }
        }

        var anchors = wrapper.querySelectorAll('a[href]');
        for (var anchor_index = 0; anchor_index < anchors.length; anchor_index++) {
            var anchor = anchors[anchor_index];
            if (this.isExternalUrl(anchor.getAttribute('href'))) {
                while (anchor.firstChild) {
                    anchor.parentNode.insertBefore(anchor.firstChild, anchor);
                }
                anchor.remove();
            }
        }
        return wrapper.innerHTML;
    };

    this.isMarkdown = function(){
        return this.format === 'markdown' || this.format === 'markdown_zip';
    };

    /**
     * Whether browser-print headings should link back to the original post.
     * @param post
     * @returns {boolean}
     */
    this.shouldLinkBrowserHeadings = function(post){
        return ! this.isMarkdown()
            && ! this.excludeExternalContent
            && this.links !== 'remove'
            && typeof post.link === 'string'
            && post.link !== '';
    };

    /**
     * Wraps H1/H2 contents in hyperlinks to the original post, unless the heading already contains a link.
     * @param content_html
     * @param post_link
     * @returns {string}
     */
    this.addLinksToHeadings = function(content_html, post_link){
        var wrapper = document.createElement('div');
        wrapper.innerHTML = content_html;
        var headings = wrapper.querySelectorAll('h1, h2');
        for (var i = 0; i < headings.length; i++) {
            var heading = headings[i];
            if (heading.querySelector('a')) {
                continue;
            }
            var linked_heading = document.createElement('a');
            linked_heading.className = 'pmb-heading-link';
            linked_heading.setAttribute('href', post_link);
            while (heading.firstChild) {
                linked_heading.appendChild(heading.firstChild);
            }
            heading.appendChild(linked_heading);
        }
        return wrapper.innerHTML;
    };

    /**
     * Gets the post's title and removes "Protected:" and "Private:" from it.
     * @param post
     * @return {*}
     */
    this.getPostTitle = function(post){
        return post.title.rendered.replace(this.translations.protected, '').replace(this.translations.private,'')
    };

    /**
     * Removes awkwardly unrendered shortcodes that may have been forgotten.
     * @param content
     * @return {*}
     */
    this.maybeStripShortcodes = function (content) {
        if( ! this.shortcodes){
            return content.replace(/\[[^\]]+\]/g, '');
        }
        return content;
    };

    this.addTaxonomies = function(post) {
        var html = ' ';
        if('_embedded' in post && 'wp:term' in post._embedded) {
            for( taxonomy in post._embedded['wp:term']) {
                var term_names = [];
                var taxonomy_slug = '';
                jQuery.each(post._embedded['wp:term'][taxonomy], (key, term) => {
                    term_names.push(term.name);
                    taxonomy_slug = term.taxonomy;
                });
                if(term_names.length > 0) {
                    html += ' <span class="pmb-post-meta taxonomy-links ' + taxonomy_slug + '-links">'  + this.taxonomies[taxonomy_slug].name + ': ';
                    html += term_names.join(', ');
                    html += '</span>';
                }
            }
        }
        return html;
    };

    this.getPublishedDate = function(post)
    {
        return this.getPrettyDate(post.date);
    };

    this.getPrettyDate = function(iso_date)
    {
        var dateParser = /(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/;
        var match = iso_date.match(dateParser);
        var date = new Date(
            match[1],  // year
            match[2]-1,  // monthIndex
            match[3],  // day
            match[4],  // hours
            match[5],  // minutes
            match[6]  //seconds
        );
        var months = [
            'January', 'February',
            'March',
            'April',
            'May',
            'June',
            'July',
            'August',
            'September',
            'October',
            'November',
            'December'
        ];
        // before we used luxon, which theoretically would have translated the strings but no luck
        // and it took up a quarter megabyte. So just hardcoding English for now.
        return months[date.getMonth()] + ' ' + date.getDate() + ', '  + date.getFullYear();
    };

    /**
     * @param object post
     * @return string HTML for the featured image
     */
    this.getFeaturedImageHtml = function(post)
    {   if( '_embedded' in post && 'wp:featuredmedia' in post._embedded && typeof post._embedded['wp:featuredmedia'] == "object"
            && typeof post._embedded['wp:featuredmedia'][0] == "object"
            && typeof post._embedded['wp:featuredmedia'][0].media_details == "object") {
            var featured_media_url = null;
            if( typeof post._embedded['wp:featuredmedia'][0].media_details.sizes == "object"
                && typeof post._embedded['wp:featuredmedia'][0].media_details.sizes.full == "object") {
                featured_media_url = post._embedded['wp:featuredmedia'][0].media_details.sizes.full.source_url;
            } else if (typeof post._embedded['wp:featuredmedia'][0].source_url == "string") {
                featured_media_url = post._embedded['wp:featuredmedia'][0].source_url;
            }

            if(featured_media_url !== null) {
                if(this.excludeExternalContent && this.isExternalUrl(featured_media_url)) {
                    return '';
                }
                return '<div class="pmb-image single-featured-image-header"><img src="' + featured_media_url + '" class="wp-post-image"/></div>';
            }
        }
        return '';
    };

    this.renderCommentsOf = function(post)
    {
        let html = '';
        let has_comments = typeof post.comments !== 'undefined' && post.comments !== null && post.comments.length > 0;
        var comments_header_text = this.translations.comments;
        // There are comments

        html += '<div id="comments" class="comments-area">';
        html += '<div class="';
        if( has_comments) {
            html += 'comments-title-wrap';
        } else {
            html += 'comments-title-wrap no-responses';
            comments_header_text = this.translations.no_comments;
        }
        html +='">';
        html +='<h2 class="comments-title">' + comments_header_text + '</h2>';
        html += '</div>';
        html += '<ol class="comment-list">';
        if( has_comments) {
            let htmlAndEven = this.renderComments(post.comments, 1, true, true);
            html += htmlAndEven.html;
        }
        html += '</ol>';
        return html;
    };

    this.renderComments = function(comments, depth, evenThread, even) {
        let html = '';
        for(let i=0; i<comments.length; i++){
            let comment = comments[i];
            let comment_content = comment.content.rendered;
            if (this.excludeExternalContent) {
                comment_content = this.stripExternalContent(comment_content);
            }
            let even_text;
            if(even){
                even_text = 'even';
            } else {
                even_text = 'odd';
            }
            let even_thread_text;
            if(evenThread){
                even_thread_text = 'thread-even';
            } else {
                even_thread_text = 'thread-odd';
            }
            html += '<li id="comment-'+comment.id+'" class="'+comment.type+' '+even_text+' '+even_thread_text+' depth-'+depth+'">\n' +
                '\t\t\t<article id="div-comment-'+comment.id+'" class="comment-body">\n' +
                '\t\t\t\t<footer class="comment-meta">\n' +
                '\t\t\t\t\t<div class="comment-author vcard">\n' +
                // comment.author_avatar_urls
                '\t\t\t\t\t\t\t\t\t\t\t\t<b class="fn">'+comment.author_name+'</b> '+this.translations.says+'\t\t\t\t\t</div><!-- .comment-author -->\n' +
                '\n' +
                '\t\t\t\t\t<div class="comment-metadata">\n' +
                '\t\t\t\t\t\t\t<time datetime="'+comment.date+'">\n' +
                '\t\t\t\t\t\t\t\t'+this.getPrettyDate(comment.date)+'\t\t\t\t\t\t\t</time>\n' +
                '\t\t\t\t\t\t</a>\n' +
                '\t\t\t\t\t\t\t\t\t\t\t</div><!-- .comment-metadata -->\n' +
                '\n' +
                '\t\t\t\t\t\t\t\t\t</footer><!-- .comment-meta -->\n' +
                '\n' +
                '\t\t\t\t<div class="comment-content">\n' +
                '\t\t\t\t\t'+comment_content+
                '\t\t\t\t</div><!-- .comment-content -->\n' +
                '\n';

            if( typeof comment.children !== 'undefined' && comment.children !== null && comment.children.length > 0) {
                html += '<ol class="children">';
                let htmlAndEven = this.renderComments(comment.children, depth++, evenThread, ! even);
                even = ! htmlAndEven.even;
                html += htmlAndEven.html;
                html += '</ol>';
            }
            html += '</li>';

            // Alternate even and odd.
            evenThread = ! evenThread;
            even = ! even;
        }
        return {
            html:html,
            even:even
        };
    };
    this.copyPosts = function(){
        try{
					  copyToClip(this.posts_div.html());
					  alert(this.translations.copied);
        } catch(err) {
           alert(this.translations.copy_error);
        }

    }
    this.stopAndShowError = function(errorText){
        this.working = true;
        this.header.html(this.translations.error);
        this.status_span.html(this.translations.error_fetching_posts + this.escapeHTML(String(errorText || '')) +'<br>' + this.translations.troubleshooting);
    }
}

/**
 * Show instrutions on how to get a print preview.
 */
function avpvh_prwb_print_preview()
{
    jQuery('.pmb-waiting-message-fullpage').toggle();
}

function avpvh_prwb_help_show(id){
    jQuery('.' + id).show();
    jQuery('.pmb-help-ask').hide();
}

function avpvh_prwb_copy(){
    avpvh_prwb_print.copyPosts();

}

var avpvh_prwb_print = null;
var original_backbone_sync;
jQuery(document).ready(function () {
    avpvh_prwb_print = new PmbPrintPage(
		avpvh_prwb_print_data.data,
		avpvh_prwb_print_data.i18n
	);
	// I know I'll add babel.js someday. But for now, if there's an error initializing (probably because of a
    // Javascript syntax error, or the REST API isn't working) let the user know.
	setTimeout(function(){
        if(! avpvh_prwb_print.working){
			alert(avpvh_prwb_print_data.i18n.init_error);
		}
	},
	30000);
    wp.api.loadPromise.done( function() {
        setTimeout(
            function(){


                avpvh_prwb_print.initialize();
            },
            1000
        );
    });
    // Override Backbone's jQuery AJAX calls to be tolerant of erroneous text before the start of the JSON.
    original_backbone_sync = Backbone.sync;
    Backbone.sync = function(method,model,options){
        // Change the jQuery AJAX "converters" text-to-json method.
		options.converters = {
			'text json': function(result) {
				let new_result = result;
				try {
					return JSON.parse(new_result);
				} catch (error) {
					// Sometimes other plugins echo out junk before the start of the real JSON response.
					// Hunt for the first spot that could be the beginning of valid JSON.
				}
				while (new_result.length > 0) {
					var candidates = [
						new_result.indexOf('{'),
						new_result.indexOf('['),
						new_result.indexOf('true'),
						new_result.indexOf('false'),
						new_result.indexOf('"')
					].filter(function(idx) { return idx !== -1; });
					if (candidates.length === 0) {
						break;
					}
					var start_of_json = Math.min.apply(null, candidates);
					new_result = new_result.substring(start_of_json);
					try {
						return JSON.parse(new_result);
					} catch (error) {
						// Chop off the candidate character and keep hunting for valid JSON.
						new_result = new_result.substring(1);
					}
				}
				// Never found any valid JSON. Throw the error.
				throw new Error("No JSON found in AJAX response using custom JSON parser.");
			}
		};
        return original_backbone_sync(method,model,options);
    };
});

/**
 * Tries to copy to the clilpboard
 * From https://stackoverflow.com/a/30810322/1493883
 * @param string str
 */
function copyToClip(text) {
    // Check browser support. eg Firefox doesn't have a "ClipboardItem"
	if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
		copyToClipOld(text);
		return;
	}
	// Copy it as HTML, not plaintext
	var item = new ClipboardItem({ "text/html": new Blob([text],{type:"text/html"}) });
	navigator.clipboard.write([item]).then(function() {
		console.log('Async: Copying to clipboard was successful!');
	}, function(err) {
		console.log('Async: Could not copy text: ' + err);
		// Maybe there was a permission error? Try ye old fallback.
		copyToClipOld(text);
	});
}

/**
 * Uses a copy listener to copy to clipboard
 * @param string str
 */
function copyToClipOld(str) {
	function listener(e) {
		e.clipboardData.setData("text/html", str);
		e.clipboardData.setData("text/plain", str);
		e.preventDefault();
	}
	document.addEventListener("copy", listener);
	document.execCommand("copy");
	document.removeEventListener("copy", listener);
	console.log('Fallback: Copying to clipboard was attempted');
};
