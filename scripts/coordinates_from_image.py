import matplotlib.pyplot as plt
import matplotlib.image as mpimg
import numpy as np
import pandas as pd
from tkinter import filedialog
import tkinter as tk
import os

def select_and_click_points():
    # Hide the root tkinter window
    root = tk.Tk()
    root.withdraw()
    
    # Open file dialog to select image
    file_path = filedialog.askopenfilename(
        title="Select an image",
        filetypes=[("Image files", "*.png *.jpg *.jpeg *.bmp *.tiff *.gif")]
    )
    
    if not file_path:
        print("No file selected")
        return None, None, None
    
    # Load the image
    img = mpimg.imread(file_path)
    
    # Get image dimensions
    height, width = img.shape[:2]
    
    # Create figure and axis
    fig, ax = plt.subplots(figsize=(12, 9))
    
    # Display image with origin at bottom-left
    ax.imshow(img, origin='lower', extent=[0, width, 0, height])
    
    # Set labels and title
    ax.set_xlabel('X (pixels)')
    ax.set_ylabel('Y (pixels)')
    ax.set_title('Click on points - Press ENTER when done')
    
    # Enable grid for better point placement
    ax.grid(True, alpha=0.3)
    
    print("\n" + "="*50)
    print("POINT SELECTION MODE")
    print("="*50)
    print("Instructions:")
    print("- Left click to select points")
    print("- Press ENTER when finished selecting")
    print("- Right click to remove last point")
    print("- Close window to cancel")
    print("="*50)
    
    try:
        # Use ginput to collect points - key press Enter to finish
        points = plt.ginput(n=-1, timeout=0, show_clicks=True)
        
        # Convert to numpy array
        points = np.array(points) if points else np.array([]).reshape(0, 2)
        
    except Exception as e:
        print(f"Error during point selection: {e}")
        plt.close()
        return None, None, None
    
    if len(points) > 0:
        print(f"\n✓ Successfully extracted {len(points)} points!")
        print("-" * 40)
        print("Point #\tX (pixels)\tY (pixels)")
        print("-" * 40)
        
        for i, (x, y) in enumerate(points):
            print(f"{i+1:6d}\t{x:10.2f}\t{y:10.2f}")
        
        # Plot the selected points
        ax.plot(points[:, 0], points[:, 1], 'ro', markersize=10, 
                markerfacecolor='red', markeredgecolor='white', 
                markeredgewidth=2, label=f'{len(points)} points')
        
        # Add point numbers
        for i, (x, y) in enumerate(points):
            ax.annotate(f'{i+1}', (x, y), xytext=(8, 8), 
                       textcoords='offset points', 
                       color='white', fontweight='bold', fontsize=10,
                       bbox=dict(boxstyle='round,pad=0.3', 
                                facecolor='red', alpha=0.8))
        
        ax.legend()
        plt.title(f'Selected {len(points)} points - Ready to save!')
        plt.draw()
        
        return points, (width, height), file_path
    else:
        print("\n⚠ No points were selected")
        plt.close()
        return None, None, None

def save_points_to_csv(points, image_size, image_path, filename=None):
    """Save points to a CSV file with metadata"""
    if points is None or len(points) == 0:
        print("❌ No points to save!")
        return False
    
    try:
        if filename is None:
            # Generate default filename based on image name
            base_name = os.path.splitext(os.path.basename(image_path))[0]
            filename = f"{base_name}_points.csv"
        
        # Ensure .csv extension
        if not filename.endswith('.csv'):
            filename += '.csv'
        
        # Create DataFrame
        df = pd.DataFrame({
            'point_id': range(1, len(points) + 1),
            'x_pixels': points[:, 0].round(2),
            'y_pixels': points[:, 1].round(2)
        })
        
        # Create metadata header
        metadata_lines = [
            f"# Image: {os.path.basename(image_path)}",
            f"# Image dimensions: {image_size[0]} x {image_size[1]} pixels",
            f"# Origin: bottom-left (0,0)",
            f"# Total points: {len(points)}",
            f"# Coordinate system: pixels",
            "#"
        ]
        
        # Save with metadata
        with open(filename, 'w', newline='') as f:
            # Write metadata
            for line in metadata_lines:
                f.write(line + '\n')
            
            # Write CSV data
            df.to_csv(f, index=False)
        
        print(f"✅ Points successfully saved to: {filename}")
        print(f"📊 CSV contains {len(points)} points with metadata")
        return True
        
    except Exception as e:
        print(f"❌ Error saving CSV: {e}")
        return False

def save_points_simple_csv(points, filename):
    """Save points to simple CSV without metadata"""
    if points is None or len(points) == 0:
        print("❌ No points to save!")
        return False
    
    try:
        if not filename.endswith('.csv'):
            filename += '.csv'
            
        df = pd.DataFrame({
            'x': points[:, 0].round(2),
            'y': points[:, 1].round(2)
        })
        
        df.to_csv(filename, index=False)
        print(f"✅ Points successfully saved to: {filename}")
        return True
        
    except Exception as e:
        print(f"❌ Error saving CSV: {e}")
        return False

# Main execution
if __name__ == "__main__":
    print("🖼️  Image Point Extractor")
    print("=" * 30)
    
    points, image_size, image_path = select_and_click_points()
    
    if points is not None and len(points) > 0:
        print("\n📁 SAVE OPTIONS")
        print("-" * 20)
        
        # Automatic save prompt
        save_choice = input("Save points to CSV? [Y/n]: ").lower().strip()
        
        # Default to yes if just Enter is pressed
        if save_choice == '' or save_choice == 'y' or save_choice == 'yes':
            print("\nChoose format:")
            print("1. Detailed CSV with metadata (recommended)")
            print("2. Simple CSV (x,y only)")
            
            format_choice = input("Format [1]: ").strip()
            
            # Default to format 1
            if format_choice == '' or format_choice == '1':
                custom_name = input("Custom filename (press Enter for auto): ").strip()
                filename = custom_name if custom_name else None
                
                if save_points_to_csv(points, image_size, image_path, filename):
                    print("✅ Export completed successfully!")
                    
            elif format_choice == '2':
                filename = input("Filename [points.csv]: ").strip()
                if not filename:
                    filename = "points.csv"
                    
                if save_points_simple_csv(points, filename):
                    print("✅ Export completed successfully!")
            
        else:
            print("📋 Points displayed above - no file saved")
            
        # Display summary
        if image_size:
            print(f"\n📏 Image info:")
            print(f"   Dimensions: {image_size[0]} x {image_size[1]} pixels")
            print(f"   Coordinate range: X(0-{image_size[0]}), Y(0-{image_size[1]})")
            
    else:
        print("❌ No points selected - exiting")
    
    print("\n🔚 Program finished")
